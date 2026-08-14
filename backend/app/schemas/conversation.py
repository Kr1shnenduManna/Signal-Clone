from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.message import MessageOut
from app.schemas.user import UserOut


class ParticipantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user: UserOut
    role: str
    joined_at: datetime
    last_read_message_id: int | None = None
    is_muted: bool = False


class ConversationOut(BaseModel):
    id: int
    type: str
    name: str | None = None
    avatar_url: str | None = None
    created_by: int
    created_at: datetime
    updated_at: datetime
    participants: list[ParticipantOut] = Field(default_factory=list)
    last_message: MessageOut | None = None
    unread_count: int = 0


class ConversationCreate(BaseModel):
    type: str = Field(pattern="^(direct|group)$")
    participant_ids: list[int] = Field(min_length=1, max_length=200)
    name: str | None = Field(default=None, min_length=1, max_length=64)