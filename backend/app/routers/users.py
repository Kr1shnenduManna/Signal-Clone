from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.user import UserUpdate, UserOut
from app.security.rate_limit import authed_limit

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/me", response_model=UserOut, dependencies=[Depends(authed_limit())])
async def get_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return current_user


@router.patch("/me", response_model=UserOut, dependencies=[Depends(authed_limit())])
async def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(current_user, field, value)
    await db.commit()
    await db.refresh(current_user)
    return current_user