"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getToken } from "@/lib/auth";
import { SignalSocket, type WsState } from "@/lib/ws";
import { useAuth } from "@/contexts/AuthContext";
import type { WsEnvelope, WsOutbound } from "@/lib/types";

type WebSocketContextValue = {
  state: WsState;
  connected: boolean;
  send: (envelope: WsOutbound) => void;
  subscribe: (handler: (envelope: WsEnvelope) => void) => () => void;
};

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export function WebSocketProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const socketRef = useRef<SignalSocket | null>(null);
  const [state, setState] = useState<WsState>("idle");

  useEffect(() => {
    if (!socketRef.current) {
      socketRef.current = new SignalSocket();
      socketRef.current.onStateChange(setState);
    }
  }, []);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    if (user) {
      const token = getToken();
      if (token) socket.connect(token);
    } else {
      socket.close();
    }
    return () => {
      socket.close();
    };
  }, [user]);

  const send = useCallback((envelope: WsOutbound) => {
    socketRef.current?.send(envelope);
  }, []);

  const subscribe = useCallback((handler: (envelope: WsEnvelope) => void) => {
    const socket = socketRef.current;
    if (!socket) return () => {};
    return socket.subscribe(handler);
  }, []);

  const value = useMemo(
    () => ({ state, connected: state === "connected", send, subscribe }),
    [state, send, subscribe],
  );

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const ctx = useContext(WebSocketContext);
  if (!ctx) throw new Error("useWebSocket must be used within WebSocketProvider");
  return ctx;
}