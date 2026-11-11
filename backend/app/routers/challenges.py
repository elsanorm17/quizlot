from fastapi import APIRouter, HTTPException

from ..db import database_configured, get_connection
from ..demo_data import DEMO_CHALLENGES, DEMO_FRIENDS, DEMO_SETS
from ..schemas import ChallengePayload

router = APIRouter(prefix="/api")


@router.get("/challenges")
def list_challenges(username: str = "quizlot"):
    if not database_configured():
        return {"challenges": DEMO_CHALLENGES, "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT c.challenge_id AS id,
                       CASE
                           WHEN c.status = 'pending' AND c.opponent_id = u.user_id THEN 'incoming'
                           WHEN c.status = 'accepted' THEN 'active'
                           ELSE c.status
                       END AS status,
                       UPPER(COALESCE(fs.title, 'STUDY SET')) AS category,
                       fs.title,
                       CONCAT('Challenge on ', fs.title) AS description,
                       COUNT(f.question_num) AS questions,
                       CASE WHEN c.creator_id = u.user_id THEN opponent.username ELSE creator.username END AS opponent_username,
                       CASE WHEN c.creator_id = u.user_id THEN opponent.email ELSE creator.email END AS opponent_email,
                       c.creator_score, c.opponent_score
                FROM challenges c
                JOIN users u ON u.username = %s
                JOIN users creator ON creator.user_id = c.creator_id
                JOIN users opponent ON opponent.user_id = c.opponent_id
                JOIN flashcardSets fs ON fs.set_id = c.set_id
                LEFT JOIN flashcards f ON f.set_id = fs.set_id
                WHERE c.creator_id = u.user_id OR c.opponent_id = u.user_id
                GROUP BY c.challenge_id, c.status, fs.title, u.user_id,
                         creator.username, creator.email, opponent.username, opponent.email,
                         c.creator_score, c.opponent_score
                ORDER BY c.challenge_id DESC
                """,
                (username,),
            )
            challenges = cursor.fetchall()
            cursor.close()
        for challenge in challenges:
            challenge["statusLabel"] = {
                "incoming": "Waiting for you",
                "active": "In progress",
                "completed": "Completed",
                "declined": "Declined",
                "cancelled": "Cancelled",
            }.get(challenge["status"], challenge["status"].title())
            challenge["opponent"] = {"username": challenge.pop("opponent_username"), "email": challenge.pop("opponent_email")}
        return {"challenges": challenges, "source": "database"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load challenges.") from exc


@router.post("/challenges")
def create_challenge(payload: ChallengePayload):
    if payload.creator.lower() == payload.opponent.lower():
        raise HTTPException(status_code=400, detail="You cannot challenge yourself.")
    if not database_configured():
        opponent = next((user for user in DEMO_FRIENDS if user["username"].lower() == payload.opponent.lower()), None)
        study_set = next((study_set for study_set in DEMO_SETS if study_set["set_id"] == payload.set_id), None)
        if not opponent or not study_set:
            raise HTTPException(status_code=404, detail="Friend or study set not found.")
        challenge = {
            "id": len(DEMO_CHALLENGES) + 1,
            "status": "active",
            "statusLabel": "Invite sent",
            "category": study_set["title"].upper(),
            "title": study_set["title"],
            "description": f"Challenge sent to @{opponent['username']}",
            "questions": study_set["question_count"],
            "opponent": {"username": opponent["username"], "email": opponent["email"]},
        }
        DEMO_CHALLENGES.insert(0, challenge)
        return {"challenge": challenge, "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id, username FROM users WHERE LOWER(username) IN (LOWER(%s), LOWER(%s))", (payload.creator, payload.opponent))
            users = {user["username"].lower(): user for user in cursor.fetchall()}
            creator = users.get(payload.creator.lower())
            opponent = users.get(payload.opponent.lower())
            if not creator or not opponent:
                raise HTTPException(status_code=404, detail="Friend not found.")
            cursor.execute(
                """
                SELECT fs.set_id, fs.title, COUNT(f.question_num) AS question_count
                FROM flashcardSets fs
                LEFT JOIN flashcards f ON f.set_id = fs.set_id
                WHERE fs.set_id = %s
                GROUP BY fs.set_id, fs.title
                """,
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
            "status": "active",
            "statusLabel": "Invite sent",
            "category": study_set["title"].upper(),
            "title": study_set["title"],
            "description": f"Challenge sent to @{opponent['username']}",
            "questions": study_set["question_count"],
            "opponent": {"username": opponent["username"]},
        }
        return {"challenge": challenge, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not create challenge.") from exc