import re

from fastapi import APIRouter, Depends, HTTPException

from ..achievements import award_eligible_achievements
from ..auth import get_current_user
from ..db import database_configured, get_connection
from ..demo_data import (
    DEMO_CARDS,
    DEMO_QUIZ_ATTEMPTS,
    DEMO_SET_EXPLORATIONS,
    DEMO_SETS,
    DEMO_USERS,
)
from ..schemas import QuizSubmissionPayload, SetExplorationPayload

router = APIRouter(prefix="/api")
POINTS_BY_DIFFICULTY = {"easy": 1, "medium": 2, "hard": 3}


def _normalize_answer(answer: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", "", answer.lower())).strip()


def _answer_distance(first: str, second: str) -> int:
    previous = list(range(len(second) + 1))
    for first_index, first_char in enumerate(first, start=1):
        current = [first_index]
        for second_index, second_char in enumerate(second, start=1):
            current.append(min(
                current[second_index - 1] + 1,
                previous[second_index] + 1,
                previous[second_index - 1] + (first_char != second_char),
            ))
        previous = current
    return previous[-1]


def _grade_answer(answer: str, expected: str) -> str:
    normalized_answer = _normalize_answer(answer)
    normalized_expected = _normalize_answer(expected)
    if not normalized_answer:
        return "wrong"
    if normalized_answer == normalized_expected:
        return "correct"
    if normalized_answer in normalized_expected or normalized_expected in normalized_answer:
        return "close"
    allowed_distance = max(2, int(len(normalized_expected) * 0.2))
    return "close" if _answer_distance(normalized_answer, normalized_expected) <= allowed_distance else "wrong"


def _demo_user(username: str):
    return next((user for user in DEMO_USERS if user["username"].lower() == username.lower()), None)


@router.post("/sets/{set_id}/explore")
def explore_set(set_id: int, payload: SetExplorationPayload, current_user: dict = Depends(get_current_user)):
    if payload.username.lower() != current_user["username"].lower():
        raise HTTPException(status_code=403, detail="You can only update your own study progress.")
    study_set_exists = any(item["set_id"] == set_id for item in DEMO_SETS)
    if not database_configured():
        user = _demo_user(payload.username)
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")
        if not study_set_exists and set_id not in DEMO_CARDS:
            raise HTTPException(status_code=404, detail="Study set not found.")
        explored = DEMO_SET_EXPLORATIONS.setdefault(payload.username.lower(), set())
        explored.add(set_id)
        return {"explored_set_count": len(explored), "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM users WHERE LOWER(username) = LOWER(%s)", (payload.username,))
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="User not found.")
            cursor.execute("SELECT 1 FROM flashcardSets WHERE set_id = %s", (set_id,))
            if not cursor.fetchone():
                raise HTTPException(status_code=404, detail="Study set not found.")
            cursor.execute(
                "INSERT IGNORE INTO setExplorations (user_id, set_id) VALUES (%s, %s)",
                (user["user_id"], set_id),
            )
            cursor.execute("SELECT COUNT(*) AS explored_set_count FROM setExplorations WHERE user_id = %s", (user["user_id"],))
            explored_set_count = cursor.fetchone()["explored_set_count"]
            connection.commit()
            cursor.close()
        return {"explored_set_count": explored_set_count, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not record study set.") from exc


@router.post("/quiz-attempts")
def submit_quiz(payload: QuizSubmissionPayload, current_user: dict = Depends(get_current_user)):
    if payload.username.lower() != current_user["username"].lower():
        raise HTTPException(status_code=403, detail="You can only submit quiz results for yourself.")
    submitted = {item.question_num: item for item in payload.answers}
    if len(submitted) != len(payload.answers):
        raise HTTPException(status_code=400, detail="Each question must be answered once.")
    if not database_configured():
        user = _demo_user(payload.username)
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")
        cards = DEMO_CARDS.get(payload.set_id)
        if cards is None:
            raise HTTPException(status_code=404, detail="Study set not found.")
        if set(submitted) != {card["question_num"] for card in cards}:
            raise HTTPException(status_code=400, detail="Submit one answer for every quiz question.")
        score = 0
        num_correct = 0
        for card in cards:
            answer = submitted[card["question_num"]]
            grade = _grade_answer(answer.answer, card["answer"])
            correct = grade == "correct" or (grade == "close" and answer.accepted_close)
            if correct:
                num_correct += 1
                score += POINTS_BY_DIFFICULTY.get(card.get("difficulty", "medium"), 2)
        user["points"] += score
        DEMO_QUIZ_ATTEMPTS.append({
            "username": user["username"], "set_id": payload.set_id, "score": score,
            "num_correct": num_correct, "num_questions": len(cards),
        })
        explored = DEMO_SET_EXPLORATIONS.setdefault(payload.username.lower(), set())
        explored.add(payload.set_id)
        return {
            "points_earned": score,
            "total_points": user["points"],
            "explored_set_count": len(explored),
            "source": "demo",
        }
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM users WHERE LOWER(username) = LOWER(%s)", (payload.username,))
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="User not found.")
            cursor.execute(
                "SELECT question_num, answer, difficulty FROM flashcards WHERE set_id = %s ORDER BY question_num",
                (payload.set_id,),
            )
            cards = cursor.fetchall()
            if not cards:
                cursor.execute("SELECT 1 FROM flashcardSets WHERE set_id = %s", (payload.set_id,))
                if not cursor.fetchone():
                    raise HTTPException(status_code=404, detail="Study set not found.")
                raise HTTPException(status_code=400, detail="This study set has no quiz questions.")
            if set(submitted) != {card["question_num"] for card in cards}:
                raise HTTPException(status_code=400, detail="Submit one answer for every quiz question.")
            responses = []
            score = 0
            num_correct = 0
            for card in cards:
                answer = submitted[card["question_num"]]
                grade = _grade_answer(answer.answer, card["answer"])
                correct = grade == "correct" or (grade == "close" and answer.accepted_close)
                responses.append((card["question_num"], correct))
                if correct:
                    num_correct += 1
                    score += POINTS_BY_DIFFICULTY.get(card["difficulty"], 2)
            cursor.execute(
                "INSERT INTO quizAttempts (user_id, set_id, score, num_correct, num_questions) VALUES (%s, %s, %s, %s, %s)",
                (user["user_id"], payload.set_id, score, num_correct, len(cards)),
            )
            attempt_num = cursor.lastrowid
            cursor.executemany(
                "INSERT INTO questionResponses (attempt_num, set_id, question_number, user_id, is_correct) VALUES (%s, %s, %s, %s, %s)",
                [(attempt_num, payload.set_id, question_num, user["user_id"], correct) for question_num, correct in responses],
            )
            cursor.execute("UPDATE users SET points = points + %s WHERE user_id = %s", (score, user["user_id"]))
            cursor.execute("INSERT IGNORE INTO setExplorations (user_id, set_id) VALUES (%s, %s)", (user["user_id"], payload.set_id))
            cursor.execute("SELECT points FROM users WHERE user_id = %s", (user["user_id"],))
            total_points = cursor.fetchone()["points"]
            cursor.execute("SELECT COUNT(*) AS explored_set_count FROM setExplorations WHERE user_id = %s", (user["user_id"],))
            explored_set_count = cursor.fetchone()["explored_set_count"]
            award_eligible_achievements(cursor, user["user_id"])
            connection.commit()
            cursor.close()
        return {
            "points_earned": score,
            "total_points": total_points,
            "explored_set_count": explored_set_count,
            "source": "database",
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not submit quiz attempt.") from exc
