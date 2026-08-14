from fastapi import APIRouter, Depends, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import bearer_scheme, get_db
from app.schemas.auth import AuthOut, LoginIn, RegisterIn, RegisterOut, VerifyOtpIn
from app.schemas.user import UserOut
from app.security.rate_limit import (
    AUTH_ACCOUNT_PREFIX,
    AUTH_IP_PREFIX,
    auth_account_limit,
    auth_ip_limit,
    client_ip,
    limiter,
)
from app.services import auth_service

router = APIRouter(prefix="/api/auth", tags=["auth"])


async def _auth_success(request: Request, account: str) -> None:
    await limiter.success(f"{AUTH_IP_PREFIX}{client_ip(request)}")
    await limiter.success(f"{AUTH_ACCOUNT_PREFIX}{account}")


async def _auth_failure(request: Request, account: str) -> None:
    await limiter.failure(f"{AUTH_IP_PREFIX}{client_ip(request)}")
    await limiter.failure(f"{AUTH_ACCOUNT_PREFIX}{account}")


@router.post(
    "/register",
    response_model=RegisterOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(auth_ip_limit()), Depends(auth_account_limit("username"))],
)
async def register(payload: RegisterIn, db: AsyncSession = Depends(get_db)):
    await auth_service.register_user(
        db, payload.username, payload.phone_number, payload.display_name
    )
    return RegisterOut()


@router.post(
    "/verify-otp",
    response_model=AuthOut,
    dependencies=[Depends(auth_ip_limit()), Depends(auth_account_limit("phone_number"))],
)
async def verify_otp(
    payload: VerifyOtpIn, request: Request, db: AsyncSession = Depends(get_db)
):
    try:
        user = await auth_service.verify_otp(db, payload.phone_number, payload.otp)
    except Exception:
        await _auth_failure(request, payload.phone_number)
        raise
    await _auth_success(request, payload.phone_number)
    session = await auth_service.create_session(db, user.id)
    return AuthOut(token=session.token, user=UserOut.model_validate(user))


@router.post(
    "/login",
    response_model=AuthOut,
    dependencies=[Depends(auth_ip_limit()), Depends(auth_account_limit("username"))],
)
async def login(
    payload: LoginIn, request: Request, db: AsyncSession = Depends(get_db)
):
    try:
        user = await auth_service.login(db, payload.username)
    except Exception:
        await _auth_failure(request, payload.username)
        raise
    await _auth_success(request, payload.username)
    session = await auth_service.create_session(db, user.id)
    return AuthOut(token=session.token, user=UserOut.model_validate(user))


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(auth_ip_limit())],
)
async def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
):
    if credentials is not None:
        await auth_service.logout(db, credentials.credentials)