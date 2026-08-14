"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import type { Conversation, Message } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";
import { useWebSocket } from "@/contexts/WebSocketContext";

type ConversationsContextValue = {
  conversations: Conversation[];
  loading: boolean;
  refresh: () => Promise<void>;
  upsertConversation: (conversation: Conversation) => void;
  addMessage: (message: Message) => void;
  setUnread: (conversationId: number, count: number) => void;
  updateParticipantRead: (conversationId: number, userId: number, messageId: number) => void;
  removeConversation: (conversationId: number) => void;
};

const ConversationsContext = createContext<ConversationsContextValue | null>(null);

function sortByUpdatedAt(list: Conversation[]): Conversation[] {
  return [...list].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
}

export function ConversationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { subscribe } = useWebSocket();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    api<Conversation[]>("/api/conversations")
      .then((list) => {
        if (!cancelled) setConversations(sortByUpdatedAt(list));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const refresh = useCallback(async () => {
    const list = await api<Conversation[]>("/api/conversations");
    setConversations(sortByUpdatedAt(list));
  }, []);

  const upsertConversation = useCallback((conversation: Conversation) => {
    setConversations((prev) => {
      const exists = prev.some((c) => c.id === conversation.id);
      const next = exists
        ? prev.map((c) => (c.id === conversation.id ? conversation : c))
        : [conversation, ...prev];
      return sortByUpdatedAt(next);
    });
  }, []);

  const addMessage = useCallback(
    (message: Message) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== message.conversation_id) return c;
          const bumpUnread =
            user != null && message.sender_id !== user.id && !message.is_deleted;
          return {
            ...c,
            last_message: message,
            unread_count: bumpUnread ? c.unread_count + 1 : c.unread_count,
            updated_at: message.created_at,
          };
        }),
      );
    },
    [user],
  );

  const setUnread = useCallback((conversationId: number, count: number) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unread_count: count } : c)),
    );
  }, []);

  const updateParticipantRead = useCallback(
    (conversationId: number, userId: number, messageId: number) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id !== conversationId
            ? c
            : {
                ...c,
                participants: c.participants.map((p) =>
                  p.user.id === userId
                    ? { ...p, last_read_message_id: messageId }
                    : p,
                ),
              },
        ),
      );
    },
    [],
  );

  const removeConversation = useCallback((conversationId: number) => {
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
  }, []);

  useEffect(() => {
    return subscribe((envelope) => {
      if (envelope.type === "message:new") {
        addMessage(envelope.payload);
      } else if (envelope.type === "conversation:new") {
        upsertConversation(envelope.payload);
      } else if (envelope.type === "conversation:removed") {
        removeConversation(envelope.payload.conversation_id);
      }
    });
  }, [subscribe, addMessage, upsertConversation, removeConversation]);

  const value = useMemo(
    () => ({
      conversations,
      loading,
      refresh,
      upsertConversation,
      addMessage,
      setUnread,
      updateParticipantRead,
      removeConversation,
    }),
    [conversations, loading, refresh, upsertConversation, addMessage, setUnread, updateParticipantRead, removeConversation],
  );

  return (
    <ConversationsContext.Provider value={value}>
      {children}
    </ConversationsContext.Provider>
  );
}

export function useConversations() {
  const ctx = useContext(ConversationsContext);
  if (!ctx) throw new Error("useConversations must be used within ConversationsProvider");
  return ctx;
}