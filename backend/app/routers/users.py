from fastapi import APIRouter, Depends, HTTPException

from ..auth import get_current_user
from ..db import database_configured, get_connection
from ..demo_data import DEMO_QUIZ_ATTEMPTS, DEMO_SET_EXPLORATIONS, DEMO_USERS
from ..schemas import FriendRequestPayload

router = APIRouter(prefix="/api")


@router.get("/users/search")
def search_users_endpoint(username: str, query: str = ""):
    return search_users(username, query)


@router.get("/users/{username}")
def get_user(username: str):
    if not database_configured():
        user = next((item for item in DEMO_USERS if item["username"].lower() == username.lower()), None)
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")
        attempts = [item for item in DEMO_QUIZ_ATTEMPTS if item["username"].lower() == username.lower()]
        explored_set_count = len(DEMO_SET_EXPLORATIONS.get(username.lower(), set()))
        return {
            **user,
            "attempted_set_count": len(attempts),
            "explored_set_count": explored_set_count,
            "source": "demo",
        }
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT u.user_id, u.username, u.email, u.points,
                       (SELECT COUNT(*) FROM flashcardSets fs WHERE fs.user_id = u.user_id) AS created_set_count,
                       (SELECT COUNT(*) FROM quizAttempts qa WHERE qa.user_id = u.user_id) AS attempted_set_count,
                       (SELECT COUNT(*) FROM setExplorations se WHERE se.user_id = u.user_id) AS explored_set_count,
                       (SELECT COUNT(*) FROM friends f WHERE f.user_id = u.user_id OR f.friend_id = u.user_id) AS friend_count,
                       (SELECT COUNT(*) FROM challenges c WHERE c.status = 'completed'
                           AND ((c.creator_id = u.user_id AND c.creator_score > c.opponent_score)
                             OR (c.opponent_id = u.user_id AND c.opponent_score > c.creator_score))) AS challenges_won
                FROM users u
                WHERE LOWER(u.username) = LOWER(%s)
                """,
                (username,),
            )
            user = cursor.fetchone()
            cursor.close()
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")
        return {**user, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not load user.") from exc


def search_users(username: str, query: str = ""):
    normalized_query = query.strip().lower()
    if not normalized_query:
        return {"users": [], "source": "demo" if not database_configured() else "database"}
    if not database_configured():
        users = [
            user for user in DEMO_USERS
            if user["username"].lower() != username.lower()
            and normalized_query in f'{user["username"]} {user["email"]}'.lower()
        ]
        return {"users": [{**user, "status": "none"} for user in users], "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
            current_user = cursor.fetchone()
            if not current_user:
                raise HTTPException(status_code=404, detail="User not found.")
            cursor.execute(
                """
                SELECT u.username, u.email, u.points,
                       CASE
                           WHEN f.user_id IS NOT NULL THEN 'friends'
                           WHEN outgoing.status = 'pending' THEN 'requested'
                           WHEN incoming.status = 'pending' THEN 'incoming'
                           ELSE 'none'
                       END AS status
                FROM users u
                LEFT JOIN friends f ON (f.user_id = %s AND f.friend_id = u.user_id)
                                  OR (f.friend_id = %s AND f.user_id = u.user_id)
                LEFT JOIN friendRequests outgoing ON outgoing.sender_id = %s
                                                  AND outgoing.receiver_id = u.user_id
                LEFT JOIN friendRequests incoming ON incoming.sender_id = u.user_id
                                                  AND incoming.receiver_id = %s
                WHERE u.user_id <> %s
                  AND (LOWER(u.username) LIKE %s OR LOWER(u.email) LIKE %s)
                ORDER BY u.username
                LIMIT 25
                """,
                (current_user["user_id"], current_user["user_id"], current_user["user_id"], current_user["user_id"], current_user["user_id"], f"%{normalized_query}%", f"%{normalized_query}%"),
            )
            users = cursor.fetchall()
            cursor.close()
        return {"users": users, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not search users.") from exc


@router.post("/friend-requests")
def create_friend_request(payload: FriendRequestPayload, current_user: dict = Depends(get_current_user)):
    if payload.sender.lower() != current_user["username"].lower():
        raise HTTPException(status_code=403, detail="You can only send a friend request as yourself.")
    if payload.sender.lower() == payload.receiver.lower():
        raise HTTPException(status_code=400, detail="You cannot add yourself.")
    if not database_configured():
        receiver = next((user for user in DEMO_USERS if user["username"].lower() == payload.receiver.lower()), None)
        if not receiver:
            raise HTTPException(status_code=404, detail="User not found.")
        return {"status": "requested", "username": receiver["username"], "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id, username FROM users WHERE LOWER(username) IN (LOWER(%s), LOWER(%s))", (payload.sender, payload.receiver))
            users = {user["username"].lower(): user for user in cursor.fetchall()}
            sender = users.get(payload.sender.lower())
            receiver = users.get(payload.receiver.lower())
            if not sender or not receiver:
                raise HTTPException(status_code=404, detail="User not found.")
            cursor.execute(
                "SELECT 1 FROM friends WHERE (user_id = %s AND friend_id = %s) OR (user_id = %s AND friend_id = %s)",
                (sender["user_id"], receiver["user_id"], receiver["user_id"], sender["user_id"]),
            )
            if cursor.fetchone():
                return {"status": "friends", "username": receiver["username"], "source": "database"}
            cursor.execute(
                "INSERT INTO friendRequests (sender_id, receiver_id, status) VALUES (%s, %s, 'pending') ON DUPLICATE KEY UPDATE status = 'pending'",
                (sender["user_id"], receiver["user_id"]),
            )
            connection.commit()
            cursor.close()
        return {"status": "requested", "username": receiver["username"], "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not send friend request.") from exc