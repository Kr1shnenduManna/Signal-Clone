from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import Conversation, ConversationParticipant
from app.models.message import Message, MessageStatus, MessageStatusValue, MessageType
from app.models.user import User
from app.services.conversation_service import ensure_participant, touch_conversation


async def participant_ids(db: AsyncSession, conversation_id: int) -> list[int]:
    result = await db.execute(
        select(ConversationParticipant.user_id).where(
            ConversationParticipant.conversation_id == conversation_id
        )
    )
    return [row for (row,) in result.all()]


async def create_message(
    db: AsyncSession,
    sender: User,
    conversation_id: int,
    content: str,
    reply_to_id: int | None,
) -> Message:
    await ensure_participant(db, sender.id, conversation_id)

    message = Message(
        conversation_id=conversation_id,
        sender_id=sender.id,
        sender=sender,
        content=content,
        type=MessageType.text,
        reply_to_id=reply_to_id,
    )
    db.add(message)
    await db.flush()

    conversation = await db.get(Conversation, conversation_id)
    if conversation is not None:
        touch_conversation(conversation)

    # One status row per recipient, starting at "sent".
    for other_id in await participant_ids(db, conversation_id):
        if other_id != sender.id:
            db.add(
                MessageStatus(
                    message_id=message.id,
                    user_id=other_id,
                    status=MessageStatusValue.sent,
                )
            )
    await db.commit()

    return message


async def mark_delivered(
    db: AsyncSession, message_id: int, recipient_ids: list[int]
) -> list[MessageStatus]:
    """Upgrade statuses from sent -> delivered for recipients known to be online."""
    if not recipient_ids:
        return []
    result = await db.execute(
        select(MessageStatus).where(
            MessageStatus.message_id == message_id,
            MessageStatus.user_id.in_(recipient_ids),
        )
    )
    updated: list[MessageStatus] = []
    for row in result.scalars().all():
        if row.status == MessageStatusValue.sent:
            row.status = MessageStatusValue.delivered
            updated.append(row)
    if updated:
        await db.commit()
    return updated


async def mark_read_receipts(
    db: AsyncSession, user_id: int, conversation_id: int
) -> list[tuple[int, int]]:
    """Mark every status row belonging to `user_id` in a conversation as read.

    Returns [(message_id, sender_id)] so callers can push live read receipts
    back to the senders.
    """
    result = await db.execute(
        select(MessageStatus, Message.sender_id)
        .join(Message, Message.id == MessageStatus.message_id)
        .where(
            Message.conversation_id == conversation_id,
            MessageStatus.user_id == user_id,
        )
    )
    affected: list[tuple[int, int]] = []
    for row, sender_id in result.all():
        if row.status != MessageStatusValue.read:
            row.status = MessageStatusValue.read
            affected.append((row.message_id, sender_id))
    if affected:
        await db.commit()
    return affected