"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import type { Conversation } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";
import { useWebSocket } from "@/contexts/WebSocketContext";

type Presence = { is_online: boolean; last_seen_at: string };

type PresenceContextValue = {
  getPresence: (userId: number) => Presence | null;
};

const PresenceContext = createContext<PresenceContextValue | null>(null);

export function PresenceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { subscribe } = useWebSocket();
  const [presence, setPresence] = useState<Record<number, Presence>>({});

  // Seed initial online/last-seen state from conversation participants so a
  // contact who connected before us is still shown as online.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api<Conversation[]>("/api/conversations")
      .then((list) => {
        if (cancelled) return;
        const seed: Record<number, Presence> = {};
        for (const c of list) {
          for (const p of c.participants) {
            if (p.user.id !== user.id && !(p.user.id in seed)) {
              seed[p.user.id] = {
                is_online: p.user.is_online,
                last_seen_at: p.user.last_seen_at,
              };
            }
          }
        }
        setPresence((prev) => ({ ...seed, ...prev }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    return subscribe((envelope) => {
      if (envelope.type !== "presence:update") return;
      const { user_id, is_online, last_seen_at } = envelope.payload;
      setPresence((prev) => ({ ...prev, [user_id]: { is_online, last_seen_at } }));
    });
  }, [subscribe]);

  const value = useMemo(
    () => ({
      getPresence: (userId: number) => presence[userId] ?? null,
    }),
    [presence],
  );

  return (
    <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>
  );
}

export function usePresence() {
  const ctx = useContext(PresenceContext);
  if (!ctx) throw new Error("usePresence must be used within PresenceProvider");
  return ctx;
}
