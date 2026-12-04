import re
from fastapi import APIRouter, Depends, HTTPException

from ..achievements import award_eligible_achievements
from ..auth import get_current_user
from ..db import database_configured, get_connection
from ..demo_data import (
    DEMO_CARDS,
    DEMO_CHALLENGES,
    DEMO_CHALLENGE_ATTEMPTS,
    DEMO_FRIENDS,
    DEMO_SETS,
    DEMO_USERS,
)
from ..schemas import ChallengeActionPayload, ChallengePayload, ChallengeSubmissionPayload

router = APIRouter(prefix="/api")
POINTS_BY_DIFFICULTY = {"easy": 1, "medium": 2, "hard": 3}


def _normalize_answer(answer):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", "", answer.lower())).strip()


def _correct(answer, expected):
    return bool(_normalize_answer(answer)) and _normalize_answer(answer) == _normalize_answer(expected)


def _demo_challenge(challenge_id):
    return next((item for item in DEMO_CHALLENGES if item["id"] == challenge_id), None)


def _demo_card_results(challenge, creator_answers, opponent_answers):
    cards = DEMO_CARDS.get(challenge["set_id"], [])
    outcomes = []
    creator_score = 0
    opponent_score = 0
    for card in cards:
        question_num = card["question_num"]
        creator_correct = creator_answers.get(question_num, False)
        opponent_correct = opponent_answers.get(question_num, False)
        base_points = POINTS_BY_DIFFICULTY.get(card.get("difficulty", "medium"), 2)
        creator_points = base_points * (2 if not opponent_correct else 1) if creator_correct else 0
        opponent_points = base_points * (2 if not creator_correct else 1) if opponent_correct else 0
        creator_score += creator_points
        opponent_score += opponent_points
        outcomes.append({
            "question_num": question_num,
            "question": card["question"],
            "correct_answer": card["answer"],
            "your_correct": creator_correct,
            "opponent_correct": opponent_correct,
            "creator_points": creator_points,
            "opponent_points": opponent_points,
        })
    return creator_score, opponent_score, outcomes


def _demo_result(challenge, username):
    attempts = DEMO_CHALLENGE_ATTEMPTS.get(challenge["id"], {})
    creator_name = challenge["creator"]
    opponent_name = challenge["opponent"]["username"]
    creator_attempt = attempts.get(creator_name)
    opponent_attempt = attempts.get(opponent_name)
    if not creator_attempt or not opponent_attempt:
        return None
    creator_score, opponent_score, outcomes = _demo_card_results(
        challenge, creator_attempt, opponent_attempt
    )
    is_creator = username.lower() == creator_name.lower()
    your_score = creator_score if is_creator else opponent_score
    other_score = opponent_score if is_creator else creator_score
    for outcome in outcomes:
        outcome["your_correct"], outcome["opponent_correct"] = (
            (outcome["your_correct"], outcome["opponent_correct"])
            if is_creator
            else (outcome["opponent_correct"], outcome["your_correct"])
        )
        outcome["points_earned"] = outcome.pop("creator_points" if is_creator else "opponent_points")
        outcome["opponent_points"] = outcome.pop("opponent_points" if is_creator else "creator_points")
        outcome.pop("creator_points", None)
    return {
        "your_score": your_score,
        "opponent_score": other_score,
        "your_correct": sum(item["your_correct"] for item in outcomes),
        "opponent_correct": sum(item["opponent_correct"] for item in outcomes),
        "winner": creator_name if creator_score > opponent_score else opponent_name if opponent_score > creator_score else None,
        "questions": outcomes,
    }


def _format_demo_challenge(challenge, username):
    is_creator = challenge["creator"].lower() == username.lower()
    is_opponent = challenge["opponent"]["username"].lower() == username.lower()
    attempts = DEMO_CHALLENGE_ATTEMPTS.get(challenge["id"], {})
    challenge_status = challenge["status"]
    status = "incoming" if challenge_status == "pending" and is_opponent else (
        "active" if challenge_status in ("pending", "accepted") else challenge_status
    )
    return {
        **challenge,
        "status": status,
        "statusLabel": "Waiting for you" if status == "incoming" else (
            "Waiting for friend" if challenge_status == "pending" else
            "In progress" if status == "active" else "Completed"
        ),
        "accepted": challenge_status != "pending",
        "my_completed": username.lower() in {name.lower() for name in attempts},
        "opponent_completed": (challenge["opponent"]["username"] if is_creator else challenge["creator"]).lower() in {name.lower() for name in attempts},
        "opponent": challenge["opponent"] if is_creator else {"username": challenge["creator"]},
        "role": "creator" if is_creator else "opponent",
        "results": _demo_result(challenge, username) if challenge_status == "completed" else None,
    }


def _require_current_user(username, current_user):
    if username.lower() != current_user["username"].lower():
        raise HTTPException(status_code=403, detail="You can only access your own challenges.")


@router.get("/challenges")
def list_challenges(username: str = "quizlot", current_user: dict = Depends(get_current_user)):
    _require_current_user(username, current_user)
    if not database_configured():
        challenges = [
            _format_demo_challenge(challenge, username)
            for challenge in DEMO_CHALLENGES
            if challenge["status"] != "declined"
            and username.lower() in (challenge["creator"].lower(), challenge["opponent"]["username"].lower())
        ]
        return {"challenges": challenges, "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT c.challenge_id AS id, c.set_id, c.status AS database_status,
                       c.creator_id, u.user_id AS current_user_id,
                       UPPER(COALESCE(fs.title, 'STUDY SET')) AS category,
                       fs.title, CONCAT('Challenge on ', fs.title) AS description,
                       (SELECT COUNT(*) FROM flashcards f WHERE f.set_id = c.set_id) AS questions,
                       creator.username AS creator_username,
                       opponent.username AS opponent_username,
                       creator.email AS creator_email, opponent.email AS opponent_email,
                       c.creator_score, c.opponent_score,
                       EXISTS(SELECT 1 FROM challengeAttempts ca WHERE ca.challenge_id = c.challenge_id AND ca.user_id = u.user_id) AS my_completed,
                       EXISTS(SELECT 1 FROM challengeAttempts ca WHERE ca.challenge_id = c.challenge_id AND ca.user_id <> u.user_id) AS opponent_completed
                FROM challenges c
                JOIN users u ON LOWER(u.username) = LOWER(%s)
                JOIN users creator ON creator.user_id = c.creator_id
                JOIN users opponent ON opponent.user_id = c.opponent_id
                JOIN flashcardSets fs ON fs.set_id = c.set_id
                WHERE (c.creator_id = u.user_id OR c.opponent_id = u.user_id)
                  AND c.status <> 'declined'
                ORDER BY c.challenge_id DESC
                """,
                (username,),
            )
            rows = cursor.fetchall()
            cursor.close()
        challenges = []
        for row in rows:
            is_creator = row["creator_id"] == row["current_user_id"]
            db_status = row.pop("database_status")
            row.pop("creator_id")
            row.pop("current_user_id")
            row["role"] = "creator" if is_creator else "opponent"
            row["status"] = "incoming" if db_status == "pending" and not is_creator else (
                "active" if db_status in ("pending", "accepted") else db_status
            )
            row["accepted"] = db_status != "pending"
            row["statusLabel"] = {
                "incoming": "Waiting for you",
                "active": "In progress" if row["accepted"] else "Waiting for friend",
                "completed": "Completed",
                "declined": "Declined",
                "cancelled": "Cancelled",
            }.get(row["status"], row["status"].title())
            if not is_creator:
                row["creator_score"], row["opponent_score"] = row["opponent_score"], row["creator_score"]
            row["opponent"] = {
                "username": row.pop("opponent_username") if is_creator else row.pop("creator_username"),
                "email": row.pop("opponent_email") if is_creator else row.pop("creator_email"),
            }
            row.pop("creator_username", None)
            row.pop("opponent_username", None)
            row.pop("creator_email", None)
            row.pop("opponent_email", None)
            challenges.append(row)
        return {"challenges": challenges, "source": "database"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load challenges.") from exc


@router.post("/challenges")
def create_challenge(payload: ChallengePayload, current_user: dict = Depends(get_current_user)):
    _require_current_user(payload.creator, current_user)
    if payload.creator.lower() == payload.opponent.lower():
        raise HTTPException(status_code=400, detail="You cannot challenge yourself.")
    if not database_configured():
        opponent = next((user for user in DEMO_FRIENDS if user["username"].lower() == payload.opponent.lower()), None)
        study_set = next((item for item in DEMO_SETS if item["set_id"] == payload.set_id), None)
        if not opponent or not study_set:
            raise HTTPException(status_code=404, detail="Friend or study set not found.")
        challenge_id = max([99, *(item["id"] for item in DEMO_CHALLENGES)]) + 1
        challenge = {
            "id": challenge_id,
            "set_id": study_set["set_id"],
            "creator": payload.creator,
            "status": "pending",
            "category": study_set["title"].upper(),
            "title": study_set["title"],
            "description": f"Challenge sent to @{opponent['username']}",
            "questions": len(DEMO_CARDS.get(payload.set_id, [])),
            "opponent": {"username": opponent["username"], "email": opponent["email"]},
        }
        DEMO_CHALLENGES.insert(0, challenge)
        return {"challenge": _format_demo_challenge(challenge, payload.creator), "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "SELECT user_id, username, email FROM users WHERE LOWER(username) IN (LOWER(%s), LOWER(%s))",
                (payload.creator, payload.opponent),
            )
            users = {user["username"].lower(): user for user in cursor.fetchall()}
            creator = users.get(payload.creator.lower())
            opponent = users.get(payload.opponent.lower())
            if not creator or not opponent:
                raise HTTPException(status_code=404, detail="Friend not found.")
            cursor.execute(
                "SELECT fs.set_id, fs.title, COUNT(f.question_num) AS question_count FROM flashcardSets fs LEFT JOIN flashcards f ON f.set_id = fs.set_id WHERE fs.set_id = %s GROUP BY fs.set_id, fs.title",
                (payload.set_id,),
            )
            study_set = cursor.fetchone()
            if not study_set:
                raise HTTPException(status_code=404, detail="Study set not found.")
            cursor.execute(
                "INSERT INTO challenges (creator_id, opponent_id, set_id) VALUES (%s, %s, %s)",
                (creator["user_id"], opponent["user_id"], payload.set_id),
            )
            connection.commit()
            challenge_id = cursor.lastrowid
            cursor.close()
        challenge = {
            "id": challenge_id,
            "set_id": study_set["set_id"],
            "status": "active",
            "statusLabel": "Waiting for friend",
            "accepted": False,
            "role": "creator",
            "category": study_set["title"].upper(),
            "title": study_set["title"],
            "description": f"Challenge sent to @{opponent['username']}",
            "questions": study_set["question_count"],
            "opponent": {"username": opponent["username"], "email": opponent["email"]},
        }
        return {"challenge": challenge, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not create challenge.") from exc


@router.post("/challenges/{challenge_id}/accept")
def accept_challenge(challenge_id: int, payload: ChallengeActionPayload, current_user: dict = Depends(get_current_user)):
    _require_current_user(payload.username, current_user)
    if not database_configured():
        challenge = _demo_challenge(challenge_id)
        if not challenge or challenge["opponent"]["username"].lower() != payload.username.lower():
            raise HTTPException(status_code=404, detail="Challenge not found.")
        if challenge["status"] != "pending":
            raise HTTPException(status_code=409, detail="Challenge is no longer waiting for acceptance.")
        challenge["status"] = "accepted"
        return {"challenge": _format_demo_challenge(challenge, payload.username)}
    return _change_challenge_status(challenge_id, payload.username, "accepted")


@router.post("/challenges/{challenge_id}/decline")
def decline_challenge(challenge_id: int, payload: ChallengeActionPayload, current_user: dict = Depends(get_current_user)):
    _require_current_user(payload.username, current_user)
    if not database_configured():
        challenge = _demo_challenge(challenge_id)
        if not challenge or challenge["opponent"]["username"].lower() != payload.username.lower():
            raise HTTPException(status_code=404, detail="Challenge not found.")
        if challenge["status"] != "pending":
            raise HTTPException(status_code=409, detail="Challenge is no longer waiting for acceptance.")
        challenge["status"] = "declined"
        return {"status": "declined"}
    return _change_challenge_status(challenge_id, payload.username, "declined")


def _change_challenge_status(challenge_id, username, status):
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "SELECT c.status, opponent.username AS opponent FROM challenges c JOIN users creator ON creator.user_id = c.creator_id JOIN users opponent ON opponent.user_id = c.opponent_id WHERE c.challenge_id = %s AND LOWER(opponent.username) = LOWER(%s)",
                (challenge_id, username),
            )
            challenge = cursor.fetchone()
            if not challenge:
                raise HTTPException(status_code=404, detail="Challenge not found.")
            if challenge["status"] != "pending":
                raise HTTPException(status_code=409, detail="Challenge is no longer waiting for acceptance.")
            cursor.execute("UPDATE challenges SET status = %s WHERE challenge_id = %s", (status, challenge_id))
            connection.commit()
            cursor.close()
        return {"status": status}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not update challenge.") from exc


@router.get("/challenges/{challenge_id}")
def get_challenge(challenge_id: int, username: str, current_user: dict = Depends(get_current_user)):
    _require_current_user(username, current_user)
    if not database_configured():
        challenge = _demo_challenge(challenge_id)
        if not challenge or username.lower() not in (challenge["creator"].lower(), challenge["opponent"]["username"].lower()):
            raise HTTPException(status_code=404, detail="Challenge not found.")
        if challenge["status"] not in ("accepted", "completed"):
            raise HTTPException(status_code=409, detail="The challenge must be accepted before playing.")
        attempts = DEMO_CHALLENGE_ATTEMPTS.get(challenge_id, {})
        is_creator = challenge["creator"].lower() == username.lower()
        participant_name = challenge["creator"] if is_creator else challenge["opponent"]["username"]
        other_name = challenge["opponent"]["username"] if is_creator else challenge["creator"]
        participant_completed = participant_name.lower() in {name.lower() for name in attempts}
        opponent_completed = other_name.lower() in {name.lower() for name in attempts}
        return {
            "challenge": _format_demo_challenge(challenge, username),
            "cards": [{key: value for key, value in card.items() if key != "answer"} for card in DEMO_CARDS.get(challenge["set_id"], [])],
            "my_completed": participant_completed,
            "awaiting_opponent": participant_completed and not opponent_completed,
            "results": _demo_result(challenge, username),
        }
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "SELECT c.challenge_id AS id, c.set_id, c.status, c.creator_id, c.opponent_id, creator.username AS creator, opponent.username AS opponent, fs.title FROM challenges c JOIN users creator ON creator.user_id = c.creator_id JOIN users opponent ON opponent.user_id = c.opponent_id JOIN flashcardSets fs ON fs.set_id = c.set_id WHERE c.challenge_id = %s",
                (challenge_id,),
            )
            challenge = cursor.fetchone()
            if not challenge or username.lower() not in (challenge["creator"].lower(), challenge["opponent"].lower()):
                raise HTTPException(status_code=404, detail="Challenge not found.")
            if challenge["status"] not in ("accepted", "completed"):
                raise HTTPException(status_code=409, detail="The challenge must be accepted before playing.")
            is_creator = username.lower() == challenge["creator"].lower()
            other_id = challenge["opponent_id"] if is_creator else challenge["creator_id"]
            cursor.execute("SELECT 1 FROM challengeAttempts WHERE challenge_id = %s AND user_id = %s", (challenge_id, challenge["creator_id"] if is_creator else challenge["opponent_id"]))
            my_completed = cursor.fetchone() is not None
            cursor.execute("SELECT 1 FROM challengeAttempts WHERE challenge_id = %s AND user_id = %s", (challenge_id, other_id))
            opponent_completed = cursor.fetchone() is not None
            cursor.execute("SELECT question_num, question, difficulty FROM flashcards WHERE set_id = %s ORDER BY question_num", (challenge["set_id"],))
            cards = cursor.fetchall()
            cursor.close()
        result = _database_result(challenge_id, username) if challenge["status"] == "completed" else None
        return {
            "challenge": {
                "id": challenge_id,
                "set_id": challenge["set_id"],
                "title": challenge["title"],
                "opponent": {"username": challenge["opponent"] if is_creator else challenge["creator"]},
                "role": "creator" if is_creator else "opponent",
                "status": challenge["status"],
            },
            "cards": cards,
            "my_completed": my_completed,
            "awaiting_opponent": my_completed and not opponent_completed,
            "results": result,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load challenge.") from exc


@router.post("/challenges/{challenge_id}/submit")
def submit_challenge(challenge_id: int, payload: ChallengeSubmissionPayload, current_user: dict = Depends(get_current_user)):
    _require_current_user(payload.username, current_user)
    submitted = {item.question_num: item.answer for item in payload.answers}
    if len(submitted) != len(payload.answers):
        raise HTTPException(status_code=400, detail="Each question must be answered once.")
    if not database_configured():
        challenge = _demo_challenge(challenge_id)
        if not challenge or payload.username.lower() not in (challenge["creator"].lower(), challenge["opponent"]["username"].lower()):
            raise HTTPException(status_code=404, detail="Challenge not found.")
        if challenge["status"] != "accepted":
            raise HTTPException(status_code=409, detail="This challenge is not accepting submissions.")
        cards = DEMO_CARDS.get(challenge["set_id"], [])
        if set(submitted) != {card["question_num"] for card in cards}:
            raise HTTPException(status_code=400, detail="Submit one answer for every challenge question.")
        attempts = DEMO_CHALLENGE_ATTEMPTS.setdefault(challenge_id, {})
        participant_name = challenge["creator"] if payload.username.lower() == challenge["creator"].lower() else challenge["opponent"]["username"]
        if participant_name.lower() in {name.lower() for name in attempts}:
            raise HTTPException(status_code=409, detail="Your challenge attempt has already been submitted.")
        attempts[participant_name] = {
            card["question_num"]: _correct(submitted[card["question_num"]], card["answer"])
            for card in cards
        }
        demo_opponent_answers = challenge.get("demo_opponent_answers")
        if demo_opponent_answers:
            opponent_name = challenge["opponent"]["username"] if participant_name.lower() == challenge["creator"].lower() else challenge["creator"]
            attempts[opponent_name] = {
                card["question_num"]: _correct(
                    demo_opponent_answers.get(card["question_num"], ""), card["answer"]
                )
                for card in cards
            }
        both_done = all(name.lower() in {user.lower() for user in attempts} for name in (challenge["creator"], challenge["opponent"]["username"]))
        if both_done:
            challenge["status"] = "completed"
            creator_score, opponent_score, _ = _demo_card_results(
                challenge,
                attempts[challenge["creator"]],
                attempts[challenge["opponent"]["username"]],
            )
            for user in DEMO_USERS:
                if user["username"].lower() == challenge["creator"].lower():
                    user["points"] += creator_score
                elif user["username"].lower() == challenge["opponent"]["username"].lower():
                    user["points"] += opponent_score
        result = _demo_result(challenge, payload.username) if both_done else None
        return {"my_completed": True, "awaiting_opponent": not both_done, "results": result}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "SELECT c.challenge_id, c.set_id, c.status, c.creator_id, c.opponent_id, creator.username AS creator, opponent.username AS opponent FROM challenges c JOIN users creator ON creator.user_id = c.creator_id JOIN users opponent ON opponent.user_id = c.opponent_id WHERE c.challenge_id = %s",
                (challenge_id,),
            )
            challenge = cursor.fetchone()
            if not challenge or payload.username.lower() not in (challenge["creator"].lower(), challenge["opponent"].lower()):
                raise HTTPException(status_code=404, detail="Challenge not found.")
            if challenge["status"] != "accepted":
                raise HTTPException(status_code=409, detail="This challenge is not accepting submissions.")
            user_id = challenge["creator_id"] if payload.username.lower() == challenge["creator"].lower() else challenge["opponent_id"]
            cursor.execute("SELECT question_num, answer, difficulty FROM flashcards WHERE set_id = %s ORDER BY question_num", (challenge["set_id"],))
            cards = cursor.fetchall()
            expected_questions = {card["question_num"] for card in cards}
            if set(submitted) != expected_questions:
                raise HTTPException(status_code=400, detail="Submit one answer for every challenge question.")
            cursor.execute("SELECT 1 FROM challengeAttempts WHERE challenge_id = %s AND user_id = %s", (challenge_id, user_id))
            if cursor.fetchone():
                raise HTTPException(status_code=409, detail="Your challenge attempt has already been submitted.")
            correct_by_question = {
                card["question_num"]: _correct(submitted[card["question_num"]], card["answer"])
                for card in cards
            }
            cursor.execute(
                "INSERT INTO challengeAttempts (challenge_id, user_id, num_correct) VALUES (%s, %s, %s)",
                (challenge_id, user_id, sum(correct_by_question.values())),
            )
            cursor.executemany(
                "INSERT INTO challengeResponses (challenge_id, user_id, set_id, question_num, is_correct) VALUES (%s, %s, %s, %s, %s)",
                [(challenge_id, user_id, challenge["set_id"], question_num, is_correct) for question_num, is_correct in correct_by_question.items()],
            )
            other_user_id = challenge["opponent_id"] if user_id == challenge["creator_id"] else challenge["creator_id"]
            cursor.execute("SELECT question_num, is_correct FROM challengeResponses WHERE challenge_id = %s AND user_id = %s", (challenge_id, other_user_id))
            other_answers = {row["question_num"]: bool(row["is_correct"]) for row in cursor.fetchall()}
            completed = bool(other_answers) and len(other_answers) == len(cards)
            if completed:
                cursor.execute("SELECT question_num, is_correct FROM challengeResponses WHERE challenge_id = %s AND user_id = %s", (challenge_id, challenge["creator_id"]))
                creator_answers = {row["question_num"]: bool(row["is_correct"]) for row in cursor.fetchall()}
                cursor.execute("SELECT question_num, is_correct FROM challengeResponses WHERE challenge_id = %s AND user_id = %s", (challenge_id, challenge["opponent_id"]))
                opponent_answers = {row["question_num"]: bool(row["is_correct"]) for row in cursor.fetchall()}
                creator_score, opponent_score = 0, 0
                for card in cards:
                    number = card["question_num"]
                    points = POINTS_BY_DIFFICULTY.get(card["difficulty"], 2)
                    if creator_answers.get(number):
                        creator_score += points * (2 if not opponent_answers.get(number) else 1)
                    if opponent_answers.get(number):
                        opponent_score += points * (2 if not creator_answers.get(number) else 1)
                cursor.execute("UPDATE challenges SET status = 'completed', creator_score = %s, opponent_score = %s WHERE challenge_id = %s", (creator_score, opponent_score, challenge_id))
                cursor.execute("UPDATE users SET points = points + %s WHERE user_id = %s", (creator_score, challenge["creator_id"]))
                cursor.execute("UPDATE users SET points = points + %s WHERE user_id = %s", (opponent_score, challenge["opponent_id"]))
                award_eligible_achievements(cursor, challenge["creator_id"])
                award_eligible_achievements(cursor, challenge["opponent_id"])
            connection.commit()
            cursor.close()
        return {
            "my_completed": True,
            "awaiting_opponent": not completed,
            "results": _database_result(challenge_id, payload.username) if completed else None,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not submit challenge answers.") from exc


def _database_result(challenge_id, username):
    with get_connection() as connection:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            "SELECT c.creator_score, c.opponent_score, creator.username AS creator, opponent.username AS opponent, c.creator_id FROM challenges c JOIN users creator ON creator.user_id = c.creator_id JOIN users opponent ON opponent.user_id = c.opponent_id WHERE c.challenge_id = %s",
            (challenge_id,),
        )
        scores = cursor.fetchone()
        if not scores:
            cursor.close()
            return None
        cursor.execute(
            "SELECT f.question_num, f.question, f.answer AS correct_answer, f.difficulty, creator_response.is_correct AS creator_correct, opponent_response.is_correct AS opponent_correct FROM challenges c JOIN flashcards f ON f.set_id = c.set_id LEFT JOIN challengeResponses creator_response ON creator_response.challenge_id = c.challenge_id AND creator_response.user_id = c.creator_id AND creator_response.question_num = f.question_num LEFT JOIN challengeResponses opponent_response ON opponent_response.challenge_id = c.challenge_id AND opponent_response.user_id = c.opponent_id AND opponent_response.question_num = f.question_num WHERE c.challenge_id = %s ORDER BY f.question_num",
            (challenge_id,),
        )
        rows = cursor.fetchall()
        cursor.close()
    is_creator = username.lower() == scores["creator"].lower()
    outcomes = []
    for row in rows:
        creator_correct = bool(row["creator_correct"])
        opponent_correct = bool(row["opponent_correct"])
        base = POINTS_BY_DIFFICULTY.get(row["difficulty"], 2)
        creator_points = base * (2 if not opponent_correct else 1) if creator_correct else 0
        opponent_points = base * (2 if not creator_correct else 1) if opponent_correct else 0
        outcomes.append({
            "question_num": row["question_num"],
            "question": row["question"],
            "correct_answer": row["correct_answer"],
            "your_correct": creator_correct if is_creator else opponent_correct,
            "opponent_correct": opponent_correct if is_creator else creator_correct,
            "points_earned": creator_points if is_creator else opponent_points,
            "opponent_points": opponent_points if is_creator else creator_points,
        })
    your_score = scores["creator_score"] if is_creator else scores["opponent_score"]
    opponent_score = scores["opponent_score"] if is_creator else scores["creator_score"]
    winner = scores["creator"] if scores["creator_score"] > scores["opponent_score"] else scores["opponent"] if scores["opponent_score"] > scores["creator_score"] else None
    return {
        "your_score": your_score,
        "opponent_score": opponent_score,
        "your_correct": sum(item["your_correct"] for item in outcomes),
        "opponent_correct": sum(item["opponent_correct"] for item in outcomes),
        "winner": winner,
        "questions": outcomes,
    }
