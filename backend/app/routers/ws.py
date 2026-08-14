from datetime import datetime
import logging

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.config import settings
from app.database import SessionLocal
from app.models.user import Session, User
from app.schemas.message import MessageOut
from app.security.rate_limit import limiter
from app.services import message_service, presence_service
from app.ws import events
from app.ws.connection_manager import manager

logger = logging.getLogger("app.ws")

router = APIRouter(tags=["ws"])

MESSAGE_CONTENT_MAX = 4000
TEMP_ID_MAX = 64


def _positive_int(value) -> int | None:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None


def _validated_message_payload(payload: dict) -> tuple | None:
    """Validate a client `message:new` payload.

    Returns (conversation_id, content, temp_id, reply_to_id) or None when the
    payload is invalid. Validation here mirrors the REST schema rules: wrong
    types, lengths, or formats are rejected, never sanitized.
    """
    conversation_id = _positive_int(payload.get("conversation_id"))
    if conversation_id is None:
        return None

    content = payload.get("content")
    if not isinstance(content, str) or not content.strip():
        return None
    if len(content) > MESSAGE_CONTENT_MAX:
        return None

    temp_id = payload.get("temp_id")
    if temp_id is not None and (
        not isinstance(temp_id, str) or len(temp_id) > TEMP_ID_MAX
    ):
        return None

    reply_to_id = None
    if payload.get("reply_to_id") is not None:
        reply_to_id = _positive_int(payload["reply_to_id"])
        if reply_to_id is None:
            return None

    return conversation_id, content.strip(), temp_id, reply_to_id


async def _user_by_token(token: str) -> User | None:
    async with SessionLocal() as db:
        result = await db.execute(select(Session).where(Session.token == token))
        session = result.scalar_one_or_none()
        if session is None or session.expires_at < datetime.utcnow():
            return None
        return await db.get(User, session.user_id)


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = ""):
    user = await _user_by_token(token)
    if user is None:
        await websocket.close(code=4401)
        return

    await manager.connect(user.id, websocket)
    async with SessionLocal() as db:
        await presence_service.broadcast_presence(db, user, True)

    try:
        while True:
            raw = await websocket.receive_json()
            etype = raw.get("type")
            payload = raw.get("payload") or {}

            if etype == "message:new":
                await _handle_message_new(websocket, user, payload)
            elif etype in ("typing:start", "typing:stop"):
                await _handle_typing(user, payload, start=etype == "typing:start")
            elif etype == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("WebSocket error for user %s", user.id)
    finally:
        await manager.disconnect(user.id, websocket)
        async with SessionLocal() as db:
            u = await db.get(User, user.id)
            if u is None:
                u = user
            else:
                u.last_seen_at = datetime.utcnow()
                await db.commit()
            await presence_service.broadcast_presence(db, u, False)


async def _handle_message_new(
    websocket: WebSocket, user: User, payload: dict
) -> None:
    validated = _validated_message_payload(payload)
    if validated is None:
        await websocket.send_json(
            events.message_error(payload.get("temp_id"), "Invalid message")
        )
        return

    conversation_id, content, temp_id, reply_to_id = validated

    # Per-user flood control on the WebSocket write path (configurable).
    try:
        await limiter.hit(
            f"authed:user:{user.id}",
            settings.authed_rate_limit,
            settings.authed_rate_window,
        )
    except HTTPException as exc:
        await websocket.send_json(
            events.message_error(temp_id, str(exc.detail))
        )
        return

    async with SessionLocal() as db:
        try:
            message = await message_service.create_message(
                db, user, conversation_id, content, reply_to_id
            )
        except HTTPException as exc:
            await websocket.send_json(events.message_error(temp_id, str(exc.detail)))
            return

        out = MessageOut.model_validate(message).model_dump(mode="json")
        if temp_id:
            out["temp_id"] = temp_id
        ids = await message_service.participant_ids(db, conversation_id)

    # Recipients get the message without temp_id (it's only meaningful to the
    # sender's optimistic UI); the sender gets an echo that carries temp_id so
    # the client can reconcile the optimistic bubble.
    if temp_id:
        sender_out = dict(out)
    else:
        sender_out = None
    recipient_out = {k: v for k, v in out.items() if k != "temp_id"}
    for uid in ids:
        if uid == user.id and sender_out is not None:
            await manager.send_to_user(uid, events.message_new(sender_out))
        else:
            await manager.send_to_user(uid, events.message_new(recipient_out))

    online = [uid for uid in ids if uid != user.id and manager.is_online(uid)]
    if online:
        async with SessionLocal() as db:
            delivered = await message_service.mark_delivered(db, message.id, online)
        for row in delivered:
            await manager.send_to_user(
                user.id, events.message_status(row, message.conversation_id)
            )


async def _handle_typing(user: User, payload: dict, start: bool) -> None:
    conversation_id = payload.get("conversation_id")
    if not isinstance(conversation_id, int) or conversation_id <= 0:
        return
    async with SessionLocal() as db:
        ids = await message_service.participant_ids(db, conversation_id)
    if user.id not in ids:
        return
    others = [uid for uid in ids if uid != user.id]
    await manager.broadcast(others, events.typing(conversation_id, user.id, start))