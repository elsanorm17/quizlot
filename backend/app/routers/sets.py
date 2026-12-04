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

router = APIRouter(prefix="/api")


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
        with get_connection() as connection:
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