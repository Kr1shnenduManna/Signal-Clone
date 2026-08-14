from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.conversation import (
    Conversation,
    ConversationParticipant,
    ConversationType,
    ParticipantRole,
)
from app.models.message import Message, MessageStatus
from app.models.user import User
from app.schemas.conversation import ConversationOut, ParticipantOut
from app.schemas.message import MessageOut, MessageStatusOut, MessagesPage


def _participant_out(part: ConversationParticipant) -> ParticipantOut:
    return ParticipantOut(
        id=part.id,
        user=part.user,
        role=part.role.value,
        joined_at=part.joined_at,
        last_read_message_id=part.last_read_message_id,
        is_muted=part.is_muted,
    )


def _message_out(message: Message | None) -> MessageOut | None:
    if message is None:
        return None
    return MessageOut(
        id=message.id,
        conversation_id=message.conversation_id,
        sender_id=message.sender_id,
        content=message.content,
        type=message.type.value,
        reply_to_id=message.reply_to_id,
        is_deleted=message.is_deleted,
        created_at=message.created_at,
        sender=message.sender,
    )


async def ensure_participant(
    db: AsyncSession, user_id: int, conversation_id: int
) -> ConversationParticipant:
    result = await db.execute(
        select(ConversationParticipant).where(
            ConversationParticipant.conversation_id == conversation_id,
            ConversationParticipant.user_id == user_id,
        )
    )
    part = result.scalar_one_or_none()
    if part is None:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "You are not a member of this conversation"
        )
    return part


async def _load_conversation(
    db: AsyncSession, conversation_id: int
) -> Conversation:
    result = await db.execute(
        select(Conversation)
        .where(Conversation.id == conversation_id)
        .options(
            selectinload(Conversation.participants).selectinload(
                ConversationParticipant.user
            )
        )
    )
    conversation = result.scalar_one_or_none()
    if conversation is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")
    return conversation


async def _conversation_out(
    db: AsyncSession, conversation: Conversation, user_id: int
) -> ConversationOut:
    last_result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation.id)
        .options(selectinload(Message.sender))
        .order_by(Message.id.desc())
        .limit(1)
    )
    last_message = last_result.scalar_one_or_none()

    unread_count = 0
    my_part = next(
        (p for p in conversation.participants if p.user_id == user_id), None
    )
    if my_part is not None:
        count_query = select(func.count(Message.id)).where(
            Message.conversation_id == conversation.id,
            Message.sender_id != user_id,
        )
        if my_part.last_read_message_id is not None:
            count_query = count_query.where(Message.id > my_part.last_read_message_id)
        unread_count = (
            await db.execute(count_query)
        ).scalar_one()

    return ConversationOut(
        id=conversation.id,
        type=conversation.type.value,
        name=conversation.name,
        avatar_url=conversation.avatar_url,
        created_by=conversation.created_by,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        participants=[_participant_out(p) for p in conversation.participants],
        last_message=_message_out(last_message),
        unread_count=unread_count,
    )


async def list_conversations(db: AsyncSession, user_id: int) -> list[ConversationOut]:
    result = await db.execute(
        select(Conversation)
        .join(ConversationParticipant, ConversationParticipant.conversation_id == Conversation.id)
        .where(ConversationParticipant.user_id == user_id)
        .options(
            selectinload(Conversation.participants).selectinload(
                ConversationParticipant.user
            )
        )
    )
    conversations = list(result.scalars().all())
    conversations.sort(key=lambda c: c.updated_at, reverse=True)
    return [await _conversation_out(db, c, user_id) for c in conversations]


async def get_conversation(
    db: AsyncSession, user_id: int, conversation_id: int
) -> ConversationOut:
    await ensure_participant(db, user_id, conversation_id)
    conversation = await _load_conversation(db, conversation_id)
    return await _conversation_out(db, conversation, user_id)


async def create_conversation(
    db: AsyncSession,
    user: User,
    ctype: str,
    participant_ids: list[int],
    name: str | None,
) -> ConversationOut:
    if ctype == "direct":
        if len(set(participant_ids)) != 1:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "A direct conversation needs exactly one other participant",
            )
        other_id = participant_ids[0]
        if other_id == user.id:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "You can't message yourself"
            )
        existing = await _find_direct(db, user.id, other_id)
        if existing is not None:
            return await _conversation_out(db, existing, user.id)

        conversation = Conversation(type=ConversationType.direct, created_by=user.id)
    else:
        member_ids = list(dict.fromkeys([user.id, *participant_ids]))
        if len(member_ids) < 3:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "A group needs at least 3 members",
            )
        if not name or not name.strip():
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "A group needs a name"
            )
        conversation = Conversation(
            type=ConversationType.group, name=name.strip(), created_by=user.id
        )

    db.add(conversation)
    await db.flush()
    for member_id in member_ids if ctype == "group" else [user.id, other_id]:
        role = ParticipantRole.admin if member_id == user.id else ParticipantRole.member
        db.add(
            ConversationParticipant(
                conversation_id=conversation.id,
                user_id=member_id,
                role=role,
            )
        )
    await db.commit()
    loaded = await _load_conversation(db, conversation.id)
    return await _conversation_out(db, loaded, user.id)


async def _find_direct(
    db: AsyncSession, user_id: int, other_id: int
) -> Conversation | None:
    result = await db.execute(
        select(Conversation)
        .where(Conversation.type == ConversationType.direct)
        .options(
            selectinload(Conversation.participants).selectinload(
                ConversationParticipant.user
            )
        )
    )
    wanted = {user_id, other_id}
    for conversation in result.scalars().all():
        if {p.user_id for p in conversation.participants} == wanted:
            return conversation
    return None


async def _group_admin(
    db: AsyncSession, admin_id: int, conversation_id: int
) -> Conversation:
    conversation = await _load_conversation(db, conversation_id)
    if conversation.type != ConversationType.group:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Only group conversations have members"
        )
    my_part = next(
        (p for p in conversation.participants if p.user_id == admin_id), None
    )
    if my_part is None:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "You are not a member of this conversation"
        )
    if my_part.role != ParticipantRole.admin:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Only admins can manage group members"
        )
    return conversation


async def add_member(
    db: AsyncSession, admin_id: int, conversation_id: int, user_id: int
) -> ConversationOut:
    await _group_admin(db, admin_id, conversation_id)
    target = await db.get(User, user_id)
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")

    conversation = await _load_conversation(db, conversation_id)
    if any(p.user_id == user_id for p in conversation.participants):
        return await _conversation_out(db, conversation, admin_id)
    db.add(
        ConversationParticipant(
            conversation_id=conversation_id,
            user_id=user_id,
            role=ParticipantRole.member,
        )
    )
    touch_conversation(conversation)
    await db.commit()
    # Re-read from a clean session so the response reflects the new member.
    db.expunge_all()
    loaded = await _load_conversation(db, conversation_id)
    return await _conversation_out(db, loaded, admin_id)


async def remove_member(
    db: AsyncSession, admin_id: int, conversation_id: int, target_id: int
) -> ConversationOut:
    await _group_admin(db, admin_id, conversation_id)
    if target_id == admin_id:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Admins can't remove themselves"
        )

    conversation = await _load_conversation(db, conversation_id)
    target_part = next(
        (p for p in conversation.participants if p.user_id == target_id), None
    )
    if target_part is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found")
    if target_part.role == ParticipantRole.admin:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Admins can't be removed by other members"
        )
    await db.delete(target_part)
    touch_conversation(conversation)
    await db.commit()
    # Re-read from a clean session so the response drops the removed member.
    db.expunge_all()
    loaded = await _load_conversation(db, conversation_id)
    return await _conversation_out(db, loaded, admin_id)


async def get_messages(
    db: AsyncSession,
    user_id: int,
    conversation_id: int,
    before: int | None,
    limit: int,
) -> MessagesPage:
    await ensure_participant(db, user_id, conversation_id)
    query = (
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .options(selectinload(Message.sender))
    )
    if before is not None:
        query = query.where(Message.id < before)
    query = query.order_by(Message.id.desc()).limit(limit + 1)
    rows = list((await db.execute(query)).scalars().all())

    next_before = rows[limit].id if len(rows) > limit else None
    rows = rows[:limit]
    rows.reverse()

    statuses: list[MessageStatus] = []
    if rows:
        st_result = await db.execute(
            select(MessageStatus).where(
                MessageStatus.message_id.in_([m.id for m in rows])
            )
        )
        statuses = list(st_result.scalars().all())

    return MessagesPage(
        messages=[_message_out(m) for m in rows],
        next_before=next_before,
        statuses=[MessageStatusOut.model_validate(s) for s in statuses],
    )


async def mark_read(db: AsyncSession, user_id: int, conversation_id: int) -> int:
    part = await ensure_participant(db, user_id, conversation_id)
    latest = (
        await db.execute(
            select(func.max(Message.id)).where(
                Message.conversation_id == conversation_id
            )
        )
    ).scalar_one()
    if latest is None:
        return 0
    if part.last_read_message_id is None or latest > part.last_read_message_id:
        part.last_read_message_id = latest
        await db.commit()
    return await _unread_count(db, user_id, conversation_id)


async def _unread_count(
    db: AsyncSession, user_id: int, conversation_id: int
) -> int:
    part = await ensure_participant(db, user_id, conversation_id)
    query = select(func.count(Message.id)).where(
        Message.conversation_id == conversation_id,
        Message.sender_id != user_id,
    )
    if part.last_read_message_id is not None:
        query = query.where(Message.id > part.last_read_message_id)
    return (await db.execute(query)).scalar_one()


def touch_conversation(conversation: Conversation, at: datetime | None = None) -> None:
    conversation.updated_at = at or datetime.utcnow()