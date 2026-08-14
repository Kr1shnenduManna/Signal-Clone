from datetime import datetime

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.conversation import ConversationCreate, ConversationOut
from app.schemas.message import MessagesPage
from app.security.rate_limit import authed_limit
from app.services import conversation_service, message_service
from app.ws import events
from app.ws.connection_manager import manager

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


class MemberAdd(BaseModel):
    user_id: int = Field(ge=1)


@router.get("", response_model=list[ConversationOut], dependencies=[Depends(authed_limit())])
async def list_conversations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await conversation_service.list_conversations(db, current_user.id)


@router.post("", response_model=ConversationOut, status_code=201, dependencies=[Depends(authed_limit())])
async def create_conversation(
    payload: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conversation_service.create_conversation(
        db,
        current_user,
        payload.type,
        payload.participant_ids,
        payload.name,
    )
    if conv.type == "group":
        ids = await message_service.participant_ids(db, conv.id)
        for uid in ids:
            await manager.send_to_user(uid, events.conversation_new(conv.model_dump(mode="json")))
    return conv


@router.post("/{conversation_id}/members", response_model=ConversationOut, dependencies=[Depends(authed_limit())])
async def add_member(
    conversation_id: int,
    payload: MemberAdd,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conversation_service.add_member(
        db, current_user.id, conversation_id, payload.user_id
    )
    ids = await message_service.participant_ids(db, conversation_id)
    for uid in ids:
        await manager.send_to_user(uid, events.conversation_new(conv.model_dump(mode="json")))
    return conv


@router.delete("/{conversation_id}/members/{user_id}", response_model=ConversationOut, dependencies=[Depends(authed_limit())])
async def remove_member(
    conversation_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conversation_service.remove_member(
        db, current_user.id, conversation_id, user_id
    )
    ids = await message_service.participant_ids(db, conversation_id)
    for uid in ids:
        await manager.send_to_user(uid, events.conversation_new(conv.model_dump(mode="json")))
    await manager.send_to_user(user_id, events.conversation_removed(conversation_id))
    return conv


@router.get("/{conversation_id}", response_model=ConversationOut, dependencies=[Depends(authed_limit())])
async def get_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await conversation_service.get_conversation(db, current_user.id, conversation_id)


@router.get("/{conversation_id}/messages", response_model=MessagesPage, dependencies=[Depends(authed_limit())])
async def get_messages(
    conversation_id: int,
    before: int | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await conversation_service.get_messages(
        db, current_user.id, conversation_id, before, limit
    )


@router.post("/{conversation_id}/read", response_model=dict, dependencies=[Depends(authed_limit())])
async def mark_read(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    unread = await conversation_service.mark_read(db, current_user.id, conversation_id)
    affected = await message_service.mark_read_receipts(db, current_user.id, conversation_id)
    for message_id, sender_id in affected:
        await manager.send_to_user(
            sender_id,
            events.read_receipt(
                message_id, current_user.id, datetime.utcnow().isoformat(), conversation_id
            ),
        )
    return {"unread_count": unread}