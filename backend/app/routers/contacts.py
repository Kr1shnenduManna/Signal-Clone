from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.user import ContactCreate, ContactOut, UserOut, UserSearchResult
from app.security.rate_limit import authed_limit
from app.services import contact_service

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut], dependencies=[Depends(authed_limit())])
async def list_contacts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await contact_service.list_contacts(db, current_user.id)


@router.post("", response_model=ContactOut, status_code=201, dependencies=[Depends(authed_limit())])
async def add_contact(
    payload: ContactCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await contact_service.add_contact(
        db, current_user.id, payload.contact_username
    )


@router.get("/search", response_model=list[UserSearchResult], dependencies=[Depends(authed_limit())])
async def search_contacts(
    q: str = "",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    results = await contact_service.search_users(db, q, current_user.id)
    contact_ids = {
        c.contact_user_id
        for c in await contact_service.list_contacts(db, current_user.id)
    }
    return [
        UserSearchResult(
            **UserOut.model_validate(u).model_dump(),
            is_contact=u.id in contact_ids,
        )
        for u in results
    ]