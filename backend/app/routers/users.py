from fastapi import APIRouter, Depends, HTTPException

from ..auth import get_current_user
from ..db import database_configured, get_connection
from ..demo_data import DEMO_FRIENDS, DEMO_QUIZ_ATTEMPTS, DEMO_REQUESTS, DEMO_SET_EXPLORATIONS, DEMO_USERS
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
                SELECT u.user_id, u.username, u.email, u.points
                FROM users u
                WHERE LOWER(u.username) = LOWER(%s)
                """,
                (username,),
            )
            user = cursor.fetchone()
            if not user:
                cursor.close()
                raise HTTPException(status_code=404, detail="User not found.")

            user.update({
                "created_set_count": 0,
                "attempted_set_count": 0,
                "explored_set_count": 0,
                "friend_count": 0,
                "challenges_won": 0,
            })
            try:
                cursor.execute(
                    """
                    SELECT (SELECT COUNT(*) FROM flashcardSets fs WHERE fs.user_id = %s) AS created_set_count,
                           (SELECT COUNT(*) FROM quizAttempts qa WHERE qa.user_id = %s) AS attempted_set_count,
                           (SELECT COUNT(*) FROM setExplorations se WHERE se.user_id = %s) AS explored_set_count,
                           (SELECT COUNT(*) FROM friends f WHERE f.user_id = %s OR f.friend_id = %s) AS friend_count,
                           (SELECT COUNT(*) FROM challenges c WHERE c.status = 'completed'
                               AND ((c.creator_id = %s AND c.creator_score > c.opponent_score)
                                 OR (c.opponent_id = %s AND c.opponent_score > c.creator_score))) AS challenges_won
                    """,
                    (user["user_id"],) * 7,
                )
                user.update(cursor.fetchone() or {})
            except Exception:
                # Optional profile statistics must not hide a user's points if
                # a database is missing a newer statistics table or migration.
                pass
            cursor.close()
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
        with get_connection(user_id=current_user["user_id"]) as connection:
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


@router.post("/friend-requests/{sender}/accept")
def accept_friend_request(sender: str, current_user: dict = Depends(get_current_user)):
    if sender.lower() == current_user["username"].lower():
        raise HTTPException(status_code=400, detail="You cannot accept your own friend request.")
    if not database_configured():
        request = next((item for item in DEMO_REQUESTS if item["username"].lower() == sender.lower()), None)
        if not request:
            raise HTTPException(status_code=404, detail="Pending friend request not found.")
        DEMO_REQUESTS.remove(request)
        if not any(item["username"].lower() == sender.lower() for item in DEMO_FRIENDS):
            DEMO_FRIENDS.append(request)
        return {"status": "accepted", "username": request["username"], "source": "demo"}
    try:
        with get_connection(user_id=current_user["user_id"]) as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id, username FROM users WHERE LOWER(username) IN (LOWER(%s), LOWER(%s))", (sender, current_user["username"]))
            users = {user["username"].lower(): user for user in cursor.fetchall()}
            requester = users.get(sender.lower())
            receiver = users.get(current_user["username"].lower())
            if not requester or not receiver:
                raise HTTPException(status_code=404, detail="User not found.")
            cursor.execute(
                "SELECT status FROM friendRequests WHERE sender_id = %s AND receiver_id = %s",
                (requester["user_id"], receiver["user_id"]),
            )
            request = cursor.fetchone()
            if not request or request["status"] != "pending":
                raise HTTPException(status_code=404, detail="Pending friend request not found.")
            cursor.execute(
                "UPDATE friendRequests SET status = 'accepted' WHERE sender_id = %s AND receiver_id = %s",
                (requester["user_id"], receiver["user_id"]),
            )
            cursor.execute(
                "UPDATE friendRequests SET status = 'cancelled' WHERE sender_id = %s AND receiver_id = %s AND status = 'pending'",
                (receiver["user_id"], requester["user_id"]),
            )
            first_id, second_id = sorted((requester["user_id"], receiver["user_id"]))
            cursor.execute(
                "INSERT IGNORE INTO friends (user_id, friend_id) VALUES (%s, %s)",
                (first_id, second_id),
            )
            connection.commit()
            cursor.close()
        return {"status": "accepted", "username": requester["username"], "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not accept friend request.") from exc


@router.post("/friend-requests/{sender}/decline")
def decline_friend_request(sender: str, current_user: dict = Depends(get_current_user)):
    if sender.lower() == current_user["username"].lower():
        raise HTTPException(status_code=400, detail="You cannot decline your own friend request.")
    if not database_configured():
        request = next((item for item in DEMO_REQUESTS if item["username"].lower() == sender.lower()), None)
        if not request:
            raise HTTPException(status_code=404, detail="Pending friend request not found.")
        DEMO_REQUESTS.remove(request)
        return {"status": "declined", "username": request["username"], "source": "demo"}
    try:
        with get_connection(user_id=current_user["user_id"]) as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM users WHERE LOWER(username) = LOWER(%s)", (sender,))
            requester = cursor.fetchone()
            if not requester:
                raise HTTPException(status_code=404, detail="User not found.")
            cursor.execute(
                "UPDATE friendRequests SET status = 'declined' WHERE sender_id = %s AND receiver_id = %s AND status = 'pending'",
                (requester["user_id"], current_user["user_id"]),
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Pending friend request not found.")
            connection.commit()
            cursor.close()
        return {"status": "declined", "username": sender, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not decline friend request.") from exc


@router.delete("/friend-requests/{receiver}")
def cancel_friend_request(receiver: str, current_user: dict = Depends(get_current_user)):
    if not database_configured():
        raise HTTPException(status_code=404, detail="Pending friend request not found.")
    try:
        with get_connection(user_id=current_user["user_id"]) as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM users WHERE LOWER(username) = LOWER(%s)", (receiver,))
            recipient = cursor.fetchone()
            if not recipient:
                raise HTTPException(status_code=404, detail="User not found.")
            cursor.execute(
                "UPDATE friendRequests SET status = 'cancelled' WHERE sender_id = %s AND receiver_id = %s AND status = 'pending'",
                (current_user["user_id"], recipient["user_id"]),
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Pending friend request not found.")
            connection.commit()
            cursor.close()
        return {"status": "cancelled", "username": receiver, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not cancel friend request.") from exc


@router.delete("/friends/{friend_username}")
def remove_friend(friend_username: str, current_user: dict = Depends(get_current_user)):
    if not database_configured():
        friend = next((item for item in DEMO_FRIENDS if item["username"].lower() == friend_username.lower()), None)
        if not friend:
            raise HTTPException(status_code=404, detail="Friend not found.")
        DEMO_FRIENDS.remove(friend)
        return {"status": "removed", "username": friend["username"], "source": "demo"}
    try:
        with get_connection(user_id=current_user["user_id"]) as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id FROM users WHERE LOWER(username) = LOWER(%s)", (friend_username,))
            friend = cursor.fetchone()
            if not friend:
                raise HTTPException(status_code=404, detail="User not found.")
            first_id, second_id = sorted((current_user["user_id"], friend["user_id"]))
            cursor.execute("DELETE FROM friends WHERE user_id = %s AND friend_id = %s", (first_id, second_id))
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Friendship not found.")
            connection.commit()
            cursor.close()
        return {"status": "removed", "username": friend_username, "source": "database"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not remove friend.") from exc