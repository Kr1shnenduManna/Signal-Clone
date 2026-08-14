from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, HttpUrl

from app.schemas.constants import DISPLAY_NAME_MAX, STATUS_MESSAGE_MAX, USERNAME_PATTERN


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    phone_number: str | None = None
    display_name: str
    avatar_url: str | None = None
    status_message: str | None = None
    is_online: bool = False
    last_seen_at: datetime
    created_at: datetime


class UserUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=DISPLAY_NAME_MAX)
    avatar_url: HttpUrl | None = None
    status_message: str | None = Field(
        default=None, min_length=1, max_length=STATUS_MESSAGE_MAX
    )


class ContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user: UserOut
    created_at: datetime


class ContactCreate(BaseModel):
    contact_username: str = Field(pattern=USERNAME_PATTERN)


class UserSearchResult(UserOut):
    is_contact: bool = False
