from typing import Any

from app.models.message import MessageStatus


def message_new(message: dict[str, Any]) -> dict[str, Any]:
    return {"type": "message:new", "payload": message}


def message_status(status: MessageStatus, conversation_id: int) -> dict[str, Any]:
    return {
        "type": "message:status",
        "payload": {
            "id": status.id,
            "message_id": status.message_id,
            "conversation_id": conversation_id,
            "user_id": status.user_id,
            "status": status.status.value,
            "updated_at": status.updated_at.isoformat(),
        },
    }


def read_receipt(
    message_id: int, user_id: int, updated_at: str, conversation_id: int
) -> dict[str, Any]:
    return {
        "type": "message:status",
        "payload": {
            "message_id": message_id,
            "conversation_id": conversation_id,
            "user_id": user_id,
            "status": "read",
            "updated_at": updated_at,
        },
    }


def typing(conversation_id: int, user_id: int, start: bool) -> dict[str, Any]:
    return {
        "type": "typing:start" if start else "typing:stop",
        "payload": {"conversation_id": conversation_id, "user_id": user_id},
    }


def presence(user_id: int, is_online: bool, last_seen_at: str) -> dict[str, Any]:
    return {
        "type": "presence:update",
        "payload": {
            "user_id": user_id,
            "is_online": is_online,
            "last_seen_at": last_seen_at,
        },
    }


def message_error(temp_id: str | None, error: str) -> dict[str, Any]:
    return {
        "type": "message:error",
        "payload": {"temp_id": temp_id, "error": error},
    }


def conversation_new(conversation: dict[str, Any]) -> dict[str, Any]:
    return {"type": "conversation:new", "payload": conversation}


def conversation_removed(conversation_id: int) -> dict[str, Any]:
    return {
        "type": "conversation:removed",
        "payload": {"conversation_id": conversation_id},
    }
