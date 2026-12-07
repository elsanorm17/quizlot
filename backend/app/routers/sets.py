from fastapi import APIRouter, Depends, HTTPException, Response

from ..auth import get_current_user
from ..db import database_configured, get_connection
from ..demo_data import (
    DEMO_CARDS,
    DEMO_CHALLENGES,
    DEMO_CHALLENGE_ATTEMPTS,
    DEMO_QUIZ_ATTEMPTS,
    DEMO_SETS,
    DEMO_SET_EXPLORATIONS,
)
from ..schemas import StudySetPayload

router = APIRouter(prefix="/api")


def _validated_set(payload: StudySetPayload):
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="Study set title cannot be empty.")
    if len(title) > 120:
        raise HTTPException(status_code=422, detail="Study set title must be 120 characters or fewer.")
    if not payload.cards:
        raise HTTPException(status_code=422, detail="A study set must contain at least one flashcard.")
    cards = []
    for card in payload.cards:
        question = card.question.strip()
        answer = card.answer.strip()
        if not question or not answer:
            raise HTTPException(status_code=422, detail="Each flashcard needs both a question and an answer.")
        cards.append({
            "question_num": len(cards) + 1,
            "question": question,
            "answer": answer,
            "difficulty": card.difficulty,
        })
    return title, payload.description.strip(), cards


def _set_result(set_id, title, description, owner, cards, source):
    return {
        "set_id": set_id,
        "title": title,
        "description": description,
        "owner": owner,
        "question_count": len(cards),
        "cards": cards,
        "source": source,
    }


@router.get("/sets")
def list_sets():
    if not database_configured():
        return {"items": DEMO_SETS, "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT fs.set_id, fs.title, fs.description, u.username AS owner,
                       COUNT(f.question_num) AS question_count
                FROM flashcardSets fs
                JOIN users u ON u.user_id = fs.user_id
                LEFT JOIN flashcards f ON f.set_id = fs.set_id
                GROUP BY fs.set_id, fs.title, fs.description, u.username
                ORDER BY fs.set_id DESC
                LIMIT 50
                """
            )
            items = cursor.fetchall()
            cursor.close()
        return {"items": items, "source": "database"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load study sets.") from exc


@router.get("/sets/{set_id}")
def get_set(set_id: int):
    if not database_configured():
        study_set = next((item for item in DEMO_SETS if item["set_id"] == set_id), None)
        if not study_set:
            raise HTTPException(status_code=404, detail="Study set not found.")
        return {**study_set, "cards": DEMO_CARDS.get(set_id, [])}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT fs.set_id, fs.title, fs.description, u.username AS owner,
                       COUNT(f.question_num) AS question_count
                FROM flashcardSets fs
                JOIN users u ON u.user_id = fs.user_id
                LEFT JOIN flashcards f ON f.set_id = fs.set_id
                WHERE fs.set_id = %s
                GROUP BY fs.set_id, fs.title, fs.description, u.username
                """,
                (set_id,),
            )
            study_set = cursor.fetchone()
            if not study_set:
                raise HTTPException(status_code=404, detail="Study set not found.")
            cursor.execute(
                "SELECT question_num, question, answer, difficulty FROM flashcards WHERE set_id = %s ORDER BY question_num",
                (set_id,),
            )
            study_set["cards"] = cursor.fetchall()
            cursor.close()
        return study_set
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load study set.") from exc


@router.delete("/sets/{set_id}", status_code=204)
def delete_set(set_id: int, user: dict = Depends(get_current_user)):
    if not database_configured():
        study_set = next((item for item in DEMO_SETS if item["set_id"] == set_id), None)
        if not study_set or study_set["owner"].lower() != user["username"].lower():
            raise HTTPException(status_code=404, detail="Study set not found.")
        DEMO_SETS.remove(study_set)
        DEMO_CARDS.pop(set_id, None)
        for challenge in DEMO_CHALLENGES[:]:
            if challenge["set_id"] == set_id:
                DEMO_CHALLENGES.remove(challenge)
                DEMO_CHALLENGE_ATTEMPTS.pop(challenge["id"], None)
        DEMO_QUIZ_ATTEMPTS[:] = [attempt for attempt in DEMO_QUIZ_ATTEMPTS if attempt["set_id"] != set_id]
        for explored_sets in DEMO_SET_EXPLORATIONS.values():
            explored_sets.discard(set_id)
        return Response(status_code=204)

    try:
        with get_connection(user_id=user["user_id"]) as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "SELECT set_id FROM flashcardSets WHERE set_id = %s AND user_id = %s",
                (set_id, user["user_id"]),
            )
            if not cursor.fetchone():
                raise HTTPException(status_code=404, detail="Study set not found.")
            cursor.execute("DELETE FROM questionResponses WHERE set_id = %s", (set_id,))
            cursor.execute("DELETE FROM challenges WHERE set_id = %s", (set_id,))
            cursor.execute(
                "DELETE FROM flashcardSets WHERE set_id = %s AND user_id = %s",
                (set_id, user["user_id"]),
            )
            connection.commit()
            cursor.close()
        return Response(status_code=204)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not delete study set.") from exc


@router.post("/sets")
def create_set(payload: StudySetPayload, current_user: dict = Depends(get_current_user)):
    title, description, cards = _validated_set(payload)
    if not database_configured():
        set_id = max([*(item["set_id"] for item in DEMO_SETS), *DEMO_CARDS.keys()], default=0) + 1
        study_set = {
            "set_id": set_id,
            "title": title,
            "description": description,
            "owner": current_user["username"],
            "question_count": len(cards),
        }
        DEMO_SETS.insert(0, study_set)
        DEMO_CARDS[set_id] = cards
        return _set_result(set_id, title, description, current_user["username"], cards, "demo")
    try:
        with get_connection(user_id=current_user["user_id"]) as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "INSERT INTO flashcardSets (user_id, title, description) VALUES (%s, %s, %s)",
                (current_user["user_id"], title, description),
            )
            set_id = cursor.lastrowid
            cursor.executemany(
                "INSERT INTO flashcards (set_id, question_num, question, answer, difficulty) VALUES (%s, %s, %s, %s, %s)",
                [(set_id, card["question_num"], card["question"], card["answer"], card["difficulty"]) for card in cards],
            )
            connection.commit()
            cursor.close()
        return _set_result(set_id, title, description, current_user["username"], cards, "database")
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not save study set.") from exc


@router.put("/sets/{set_id}")
def update_set(set_id: int, payload: StudySetPayload, current_user: dict = Depends(get_current_user)):
    title, description, cards = _validated_set(payload)
    if not database_configured():
        study_set = next((item for item in DEMO_SETS if item["set_id"] == set_id), None)
        if not study_set:
            raise HTTPException(status_code=404, detail="Study set not found.")
        if study_set["owner"].lower() != current_user["username"].lower():
            raise HTTPException(status_code=403, detail="You can only edit your own study sets.")
        study_set.update({"title": title, "description": description, "question_count": len(cards)})
        DEMO_CARDS[set_id] = cards
        return _set_result(set_id, title, description, study_set["owner"], cards, "demo")
    try:
        with get_connection(user_id=current_user["user_id"]) as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM flashcardSets WHERE set_id = %s", (set_id,))
            existing_set = cursor.fetchone()
            if not existing_set:
                raise HTTPException(status_code=404, detail="Study set not found.")
            if existing_set["user_id"] != current_user["user_id"]:
                raise HTTPException(status_code=403, detail="You can only edit your own study sets.")
            cursor.execute(
                """
                SELECT f.question_num
                FROM flashcards f
                WHERE f.set_id = %s AND f.question_num > %s
                  AND (EXISTS (SELECT 1 FROM questionResponses qr WHERE qr.set_id = f.set_id AND qr.question_number = f.question_num)
                    OR EXISTS (SELECT 1 FROM challengeResponses cr WHERE cr.set_id = f.set_id AND cr.question_num = f.question_num))
                LIMIT 1
                """,
                (set_id, len(cards)),
            )
            if cursor.fetchone():
                raise HTTPException(status_code=409, detail="A removed flashcard has quiz history and cannot be deleted.")
            cursor.execute(
                "UPDATE flashcardSets SET title = %s, description = %s WHERE set_id = %s",
                (title, description, set_id),
            )
            cursor.execute("DELETE FROM flashcards WHERE set_id = %s AND question_num > %s", (set_id, len(cards)))
            cursor.executemany(
                """
                INSERT INTO flashcards (set_id, question_num, question, answer, difficulty)
                VALUES (%s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE question = VALUES(question), answer = VALUES(answer), difficulty = VALUES(difficulty)
                """,
                [(set_id, card["question_num"], card["question"], card["answer"], card["difficulty"]) for card in cards],
            )
            connection.commit()
            cursor.close()
        return _set_result(set_id, title, description, current_user["username"], cards, "database")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not update study set.") from exc
