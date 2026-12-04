import base64
import hashlib
import hmac
import os
import secrets
import time

from fastapi import HTTPException, Request

from .db import database_configured, get_connection
from .demo_data import DEMO_USERS

COOKIE_NAME = "quizlot_session"
SESSION_MAX_AGE = 60 * 60 * 24 * 7


def _load_session_secret() -> str | bytes:
    configured_secret = os.getenv("QUIZLOT_SECRET_KEY")
    if configured_secret:
        return configured_secret

    # Keep signed sessions stable across Cloud Run instances when an explicit
    # application secret has not been configured yet. The DB password is
    # already a deployment secret and is stable across instances/restarts.
    database_password = os.getenv("DB_PASSWORD")
    if database_password:
        return hmac.new(
            database_password.encode(),
            b"quizlot/session-signing-key/v1",
            hashlib.sha256,
        ).digest()

    if os.getenv("ENVIRONMENT", "").lower() == "production" or os.getenv("K_SERVICE"):
        raise RuntimeError("QUIZLOT_SECRET_KEY or DB_PASSWORD must be configured in production.")
    return secrets.token_bytes(32)


SESSION_SECRET = _load_session_secret()
PASSWORD_ITERATIONS = 310_000
DEMO_ACCOUNT_CREDENTIALS = [
    {"username": "quizlot", "password": "quizlot123"},
    {"username": "joe_cool", "password": "joecool123"},
]
DEMO_AUTH_USERS = {}


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PASSWORD_ITERATIONS)
    return "pbkdf2_sha256${}${}${}".format(
        PASSWORD_ITERATIONS,
        base64.urlsafe_b64encode(salt).decode().rstrip("="),
        base64.urlsafe_b64encode(derived).decode().rstrip("="),
    )


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algorithm, iterations, salt_text, expected = stored_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        salt = base64.urlsafe_b64decode(salt_text + "=" * (-len(salt_text) % 4))
        expected_bytes = base64.urlsafe_b64decode(expected + "=" * (-len(expected) % 4))
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, int(iterations))
        return hmac.compare_digest(actual, expected_bytes)
    except (ValueError, TypeError):
        return False


for _credential in DEMO_ACCOUNT_CREDENTIALS:
    _user = next(
        (user for user in DEMO_USERS if user["username"].lower() == _credential["username"].lower()),
        None,
    )
    if _user:
        DEMO_AUTH_USERS[_user["user_id"]] = {
            **_user,
            "password_hash": hash_password(_credential["password"]),
        }


def authenticate_demo_user(identifier: str, password: str) -> dict | None:
    match = next(
        (
            user for user in DEMO_AUTH_USERS.values()
            if user["username"].lower() == identifier.strip().lower()
            or user["email"].lower() == identifier.strip().lower()
        ),
        None,
    )
    if not match or not verify_password(password, match["password_hash"]):
        return None
    return {key: value for key, value in match.items() if key != "password_hash"}


def create_demo_user(username: str, email: str, password: str) -> dict:
    if any(
        user["username"].lower() == username.lower() or user["email"].lower() == email.lower()
        for user in DEMO_USERS
    ):
        raise HTTPException(status_code=409, detail="That username or email is already registered.")
    user_id = max((user["user_id"] for user in DEMO_USERS), default=0) + 1
    user = {"user_id": user_id, "username": username, "email": email, "points": 0}
    DEMO_USERS.append(user)
    DEMO_AUTH_USERS[user_id] = {**user, "password_hash": hash_password(password)}
    return user


def create_session_token(user_id: int) -> str:
    expires = int(time.time()) + SESSION_MAX_AGE
    payload = f"{user_id}.{expires}"
    secret = SESSION_SECRET.encode() if isinstance(SESSION_SECRET, str) else SESSION_SECRET
    signature = hmac.new(secret, payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}.{signature}"


def _session_user_id(token: str) -> int | None:
    try:
        user_id_text, expires_text, signature = token.split(".", 2)
        payload = f"{user_id_text}.{expires_text}"
        secret = SESSION_SECRET.encode() if isinstance(SESSION_SECRET, str) else SESSION_SECRET
        expected = hmac.new(secret, payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected) or int(expires_text) < time.time():
            return None
        return int(user_id_text)
    except (ValueError, TypeError):
        return None


def get_current_user(request: Request) -> dict:
    user_id = _session_user_id(request.cookies.get(COOKIE_NAME, ""))
    if user_id is None:
        raise HTTPException(status_code=401, detail="Please log in to continue.")
    if not database_configured():
        user = DEMO_AUTH_USERS.get(user_id)
        if not user:
            raise HTTPException(status_code=401, detail="Please log in to continue.")
        return {key: value for key, value in user.items() if key != "password_hash"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT user_id, username, email, points FROM users WHERE user_id = %s", (user_id,))
            user = cursor.fetchone()
            cursor.close()
        if not user:
            raise HTTPException(status_code=401, detail="Please log in to continue.")
        return user
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not verify your session.") from exc


def set_session_cookie(response, user_id: int) -> None:
    secure = os.getenv("COOKIE_SECURE", "").lower() == "true" or os.getenv("ENVIRONMENT", "").lower() == "production"
    response.set_cookie(
        COOKIE_NAME,
        create_session_token(user_id),
        max_age=SESSION_MAX_AGE,
        httponly=True,
        secure=secure,
        samesite="lax",
        path="/",
    )