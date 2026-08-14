from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.contact import Contact
from app.models.user import User
from app.ws import events
from app.ws.connection_manager import manager


async def contact_ids(db: AsyncSession, user_id: int) -> list[int]:
    result = await db.execute(
        select(Contact.contact_user_id).where(Contact.owner_id == user_id)
    )
    return [row for (row,) in result.all()]


async def broadcast_presence(db: AsyncSession, user: User, is_online: bool) -> None:
    ids = await contact_ids(db, user.id)
    if not ids:
        return
    await manager.broadcast(
        ids,
        events.presence(user.id, is_online, user.last_seen_at.isoformat()),
    )