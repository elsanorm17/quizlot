from pydantic import BaseModel


class FriendRequestPayload(BaseModel):
    sender: str
    receiver: str


class ChallengePayload(BaseModel):
    creator: str
    opponent: str
    set_id: int
