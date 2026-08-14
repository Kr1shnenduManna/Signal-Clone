import secrets
from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.user import Session, User


def _generate_token() -> str:
    return secrets.token_hex(32)


async def create_session(db: AsyncSession, user_id: int) -> Session:
    session = Session(
        user_id=user_id,
        token=_generate_token(),
        expires_at=datetime.utcnow() + timedelta(days=settings.session_ttl_days),
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


async def register_user(
    db: AsyncSession, username: str, phone_number: str, display_name: str
) -> User:
    existing = await db.execute(
        select(User).where(
            or_(User.username == username, User.phone_number == phone_number)
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "That username or phone number is already in use",
        )
    user = User(
        username=username,
        phone_number=phone_number,
        display_name=display_name,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


async def verify_otp(db: AsyncSession, phone_number: str, otp: str) -> User:
    if otp != settings.otp_code:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid OTP")
    result = await db.execute(select(User).where(User.phone_number == phone_number))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "No account found for that phone number"
        )
    return user


async def login(db: AsyncSession, username: str) -> User:
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "No account found for that username"
        )
    return user


async def logout(db: AsyncSession, token: str) -> None:
    result = await db.execute(select(Session).where(Session.token == token))
    session = result.scalar_one_or_none()
    if session is not None:
        await db.delete(session)
        await db.commit()