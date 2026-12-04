import re

import mysql.connector
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel

from ..auth import (
    COOKIE_NAME,
    DEMO_ACCOUNT_CREDENTIALS,
    SESSION_COOKIE_SAMESITE,
    SESSION_COOKIE_SECURE,
    authenticate_demo_user,
    create_demo_user,
    get_current_user,
    hash_password,
    set_session_cookie,
    verify_password,
)
from ..db import database_configured, get_connection

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterPayload(BaseModel):
    username: str
    email: str
    password: str


class LoginPayload(BaseModel):
    identifier: str
    password: str


def _public_user(user: dict) -> dict:
    return {
        "user_id": user["user_id"],
        "username": user["username"],
        "email": user["email"],
        "points": user.get("points", 0),
    }


@router.get("/mode")
def get_auth_mode():
    demo_mode = not database_configured()
    return {
        "demo_mode": demo_mode,
        "demo_accounts": DEMO_ACCOUNT_CREDENTIALS if demo_mode else [],
    }


@router.post("/register", status_code=201)
def register(payload: RegisterPayload, response: Response):
    username = payload.username.strip()
    email = payload.email.strip().lower()
    if not re.fullmatch(r"[A-Za-z0-9_]{3,40}", username):
        raise HTTPException(status_code=422, detail="Username must be 3–40 characters using letters, numbers, or underscores.")
    if len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise HTTPException(status_code=422, detail="Enter a valid email address.")
    if len(payload.password) < 8:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters.")
    if not database_configured():
        user = create_demo_user(username, email, payload.password)
        set_session_cookie(response, user["user_id"])
        return {"user": _public_user(user), "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "INSERT INTO users (username, email, password_hash) VALUES (%s, %s, %s)",
                (username, email, hash_password(payload.password)),
            )
            connection.commit()
            user_id = cursor.lastrowid
            cursor.execute("SELECT user_id, username, email, points FROM users WHERE user_id = %s", (user_id,))
            user = cursor.fetchone()
            cursor.close()
        set_session_cookie(response, user_id)
        return {"user": _public_user(user)}
    except mysql.connector.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="That username or email is already registered.") from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not create your account.") from exc


@router.post("/login")
def login(payload: LoginPayload, response: Response):
    if not database_configured():
        user = authenticate_demo_user(payload.identifier, payload.password)
        if not user:
            raise HTTPException(status_code=401, detail="Incorrect username/email or password.")
        set_session_cookie(response, user["user_id"])
        return {"user": _public_user(user), "source": "demo"}
    try:
        with get_connection() as connection:
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                "SELECT user_id, username, email, points, password_hash FROM users WHERE LOWER(username) = LOWER(%s) OR LOWER(email) = LOWER(%s) LIMIT 1",
                (payload.identifier.strip(), payload.identifier.strip()),
            )
            user = cursor.fetchone()
            cursor.close()
        if not user or not verify_password(payload.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail="Incorrect username/email or password.")
        set_session_cookie(response, user["user_id"])
        return {"user": _public_user(user)}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Could not log in.") from exc


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    return {"user": _public_user(user)}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        COOKIE_NAME,
        path="/",
        httponly=True,
        secure=SESSION_COOKIE_SECURE,
        samesite=SESSION_COOKIE_SAMESITE,
    )
    return {"status": "logged_out"}