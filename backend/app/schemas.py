from pydantic import BaseModel


class FriendRequestPayload(BaseModel):
    sender: str
    receiver: str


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
