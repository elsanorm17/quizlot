import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .db import database_configured
from .routers import auth, challenges, progress, sets, social, users

app = FastAPI(title="Quizlot API", version="0.1.0")

allowed_origins = ["http://localhost:5173"]
allowed_origins.extend(
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "database_configured": database_configured()}


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(sets.router)
app.include_router(social.router)
app.include_router(challenges.router)
app.include_router(progress.router)
