import asyncio
from typing import Any

from fastapi import WebSocket


class ConnectionManager:
    """Tracks active WebSocket connections, keyed by user_id.

    This is the only module that ever touches raw socket objects — services
    and routers broadcast through it and never hold connections themselves.
    """

    def __init__(self) -> None:
        self._connections: dict[int, set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.setdefault(user_id, set()).add(websocket)

    async def disconnect(self, user_id: int, websocket: WebSocket) -> None:
        async with self._lock:
            sockets = self._connections.get(user_id)
            if sockets is None:
                return
            sockets.discard(websocket)
            if not sockets:
                del self._connections[user_id]

    def is_online(self, user_id: int) -> bool:
        return user_id in self._connections

    async def send_to_user(self, user_id: int, payload: dict[str, Any]) -> None:
        sockets = self._connections.get(user_id)
        if not sockets:
            return
        for websocket in list(sockets):
            try:
                await websocket.send_json(payload)
            except Exception:
                # A dead socket is removed by the endpoint's finally block.
                continue

    async def broadcast(self, user_ids: list[int], payload: dict[str, Any]) -> None:
        for user_id in user_ids:
            await self.send_to_user(user_id, payload)


manager = ConnectionManager()
