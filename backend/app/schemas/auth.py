from pydantic import BaseModel, Field

from app.schemas.constants import OTP_PATTERN, PHONE_PATTERN, USERNAME_PATTERN
from app.schemas.user import UserOut


class RegisterIn(BaseModel):
    username: str = Field(pattern=USERNAME_PATTERN)
    phone_number: str = Field(pattern=PHONE_PATTERN)
    display_name: str = Field(min_length=1, max_length=64)


class VerifyOtpIn(BaseModel):
    phone_number: str = Field(pattern=PHONE_PATTERN)
    otp: str = Field(pattern=OTP_PATTERN)


class LoginIn(BaseModel):
    username: str = Field(pattern=USERNAME_PATTERN)


class AuthOut(BaseModel):
    token: str
    user: UserOut


class RegisterOut(BaseModel):
    ok: bool = True
