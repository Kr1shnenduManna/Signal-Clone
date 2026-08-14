import type { WsEnvelope, WsOutbound } from "./types";

const WS_BASE = process.env.NEXT_PUBLIC_WS_BASE_URL ?? "ws://localhost:8000";

export type WsState = "idle" | "connecting" | "connected" | "disconnected";

export class SignalSocket {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private handlers = new Set<(envelope: WsEnvelope) => void>();
  private queue: WsOutbound[] = [];
  private state: WsState = "idle";
  private stateHandler: ((state: WsState) => void) | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closedByUser = false;
  private attempt = 0;

  connect(token: string) {
    const sameToken = this.token === token;
    const alreadyLive =
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING);
    if (sameToken && alreadyLive) return;

    // Tear down any stale socket without letting its onclose schedule a
    // reconnect, then open a fresh connection with the current token.
    this.closedByUser = true;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.closedByUser = false;
    this.token = token;
    this.attempt = 0;
    this.open();
  }

  private open() {
    if (!this.token || this.closedByUser) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const ws = new WebSocket(`${WS_BASE}/ws?token=${encodeURIComponent(this.token)}`);
    this.ws = ws;
    this.setState("connecting");

    ws.onopen = () => {
      this.attempt = 0;
      this.setState("connected");
      this.flush();
    };
    ws.onmessage = (event) => {
      try {
        const envelope = JSON.parse(event.data as string) as WsEnvelope;
        this.handlers.forEach((handler) => handler(envelope));
      } catch {
        /* ignore malformed frames */
      }
    };
    ws.onclose = () => {
      this.setState("disconnected");
      if (this.ws === ws && !this.closedByUser) {
        this.scheduleReconnect();
      }
    };
    ws.onerror = () => {
      /* onclose drives reconnection */
    };
  }

  private scheduleReconnect() {
    if (this.closedByUser) return;
    const delay = Math.min(1000 * 2 ** this.attempt, 8000);
    this.attempt += 1;
    this.reconnectTimer = setTimeout(() => this.open(), delay);
  }

  private setState(state: WsState) {
    this.state = state;
    this.stateHandler?.(state);
  }

  onStateChange(handler: (state: WsState) => void) {
    this.stateHandler = handler;
  }

  subscribe(handler: (envelope: WsEnvelope) => void): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  send(envelope: WsOutbound) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(envelope));
    } else {
      this.queue.push(envelope);
    }
  }

  private flush() {
    while (this.queue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(this.queue.shift()));
    }
  }

  close() {
    this.closedByUser = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
    this.queue = [];
    this.setState("idle");
  }
}