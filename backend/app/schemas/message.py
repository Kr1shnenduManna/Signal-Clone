from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.user import UserOut


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    conversation_id: int
    sender_id: int
    content: str
    type: str
    reply_to_id: int | None = None
    is_deleted: bool = False
    created_at: datetime
    sender: UserOut | None = None
    temp_id: str | None = None


class MessageStatusOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    message_id: int
    user_id: int
    status: str
    updated_at: datetime


class MessagesPage(BaseModel):
    messages: list[MessageOut]
    next_before: int | None = None
    statuses: list[MessageStatusOut] = Field(default_factory=list)