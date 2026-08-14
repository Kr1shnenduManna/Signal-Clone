from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.contact import Contact
from app.models.user import User


async def list_contacts(db: AsyncSession, user_id: int) -> list[Contact]:
    result = await db.execute(
        select(Contact)
        .where(Contact.owner_id == user_id)
        .options(selectinload(Contact.contact_user))
        .order_by(Contact.created_at.desc())
    )
    return list(result.scalars().all())


async def add_contact(db: AsyncSession, owner_id: int, contact_username: str) -> Contact:
    result = await db.execute(select(User).where(User.username == contact_username))
    target = result.scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, f"No user named '{contact_username}'"
        )
    if target.id == owner_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't add yourself")

    existing = await db.execute(
        select(Contact).where(
            Contact.owner_id == owner_id, Contact.contact_user_id == target.id
        )
    )
    contact = existing.scalar_one_or_none()
    if contact is not None:
        await db.refresh(contact, attribute_names=["contact_user"])
        return contact

    contact = Contact(owner_id=owner_id, contact_user_id=target.id)
    db.add(contact)
    await db.commit()
    await db.refresh(contact)
    return contact


async def search_users(
    db: AsyncSession, query: str, current_user_id: int
) -> list[User]:
    pattern = f"%{query.strip()}%"
    result = await db.execute(
        select(User)
        .where(
            User.id != current_user_id,
            or_(
                User.username.ilike(pattern),
                User.display_name.ilike(pattern),
            ),
        )
        .order_by(User.display_name)
        .limit(20)
    )
    return list(result.scalars().all())