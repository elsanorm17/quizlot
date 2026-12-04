from typing import Literal

from pydantic import BaseModel


class FriendRequestPayload(BaseModel):
    sender: str
    receiver: str


class FlashcardPayload(BaseModel):
    question: str
    answer: str
    difficulty: Literal["easy", "medium", "hard"] = "medium"


class StudySetPayload(BaseModel):
    title: str
    description: str = ""
    cards: list[FlashcardPayload]


class ChallengePayload(BaseModel):
    creator: str
    opponent: str
    set_id: int


class ChallengeActionPayload(BaseModel):
    username: str


class ChallengeAnswer(BaseModel):
    question_num: int
    answer: str


class ChallengeSubmissionPayload(BaseModel):
    username: str
    answers: list[ChallengeAnswer]


class SetExplorationPayload(BaseModel):
    username: str


class QuizAnswer(BaseModel):
    question_num: int
    answer: str
    accepted_close: bool = False


class QuizSubmissionPayload(BaseModel):
    username: str
    set_id: int
    answers: list[QuizAnswer]
