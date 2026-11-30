from fastapi import APIRouter, HTTPException

from ..db import database_configured, get_connection
from ..demo_data import DEMO_ACHIEVEMENTS, DEMO_FRIENDS, DEMO_REQUESTS, DEMO_USERS

router = APIRouter(prefix="/api")


@router.get("/friends")
def list_friends(username: str = "quizlot"):
    if not database_configured():
        return {"friends": DEMO_FRIENDS, "requests": DEMO_REQUESTS, "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="User not found.")
            user_id = user["user_id"]
            cursor.execute(
                """
                SELECT u.username, u.email, u.points
                FROM users u
                JOIN friends f ON (f.user_id = %s AND f.friend_id = u.user_id)
                              OR (f.friend_id = %s AND f.user_id = u.user_id)
                ORDER BY u.username
                """,
                (user_id, user_id),
            )
            friends = cursor.fetchall()
            cursor.execute(
                """
                SELECT u.username, u.email, u.points
                FROM friendRequests fr
                JOIN users u ON u.user_id = fr.sender_id
                WHERE fr.receiver_id = %s AND fr.status = 'pending'
                ORDER BY u.username
                """,
                (user_id,),
            )
            requests = cursor.fetchall()
            cursor.close()
        return {"friends": friends, "requests": requests, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load friends.") from exc


@router.get("/leaderboard")
def list_leaderboard(username: str = "quizlot"):
    if not database_configured():
        entries = sorted(DEMO_USERS, key=lambda user: (-user["points"], user["username"].lower()))
        return {"entries": [{"username": user["username"], "points": user["points"]} for user in entries], "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT username, points FROM users ORDER BY points DESC, username ASC LIMIT 50")
            entries = cursor.fetchall()
            cursor.close()
        return {"entries": entries, "source": "database"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load leaderboard.") from exc


@router.get("/achievements")
def list_achievements(username: str = "quizlot"):
    if not database_configured():
        return {"achievements": DEMO_ACHIEVEMENTS, "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT a.achievement_id, a.name, a.description, a.requirement, a.category
                FROM userAchievements ua
                JOIN users u ON u.user_id = ua.user_id
                JOIN achievements a ON a.achievement_id = ua.achievement_id
                WHERE u.username = %s
                ORDER BY a.requirement DESC, a.achievement_id DESC
                """,
                (username,),
            )
            achievements = cursor.fetchall()
            cursor.close()
        return {"achievements": achievements, "source": "database"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load achievements.") from exc