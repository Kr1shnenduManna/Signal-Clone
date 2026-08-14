"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useConversations } from "@/contexts/ConversationsContext";
import { useWebSocket } from "@/contexts/WebSocketContext";
import { api } from "@/lib/api";
import { participantById } from "@/lib/utils";
import type {
  Conversation,
  Message,
  MessagesPage,
  MessageStatus,
  MessageStatusEvent,
} from "@/lib/types";
import type { TickStatus } from "@/components/chat/MessageBubble";
import ChatHeader from "@/components/layout/ChatHeader";
import MessageList from "@/components/chat/MessageList";
import MessageInput from "@/components/chat/MessageInput";
import TypingIndicator from "@/components/chat/TypingIndicator";
import GroupInfoModal from "@/components/contacts/GroupInfoModal";

const TYPING_TIMEOUT_MS = 5000;

export default function ConversationPage() {
  const params = useParams<{ conversationId: string }>();
  const conversationId = Number(params.conversationId);
  const { user } = useAuth();
  const { conversations, setUnread, upsertConversation } = useConversations();
  const { subscribe, send } = useWebSocket();
  const router = useRouter();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [statuses, setStatuses] = useState<Record<number, MessageStatusEvent[]>>({});
  const [pendingTicks, setPendingTicks] = useState<Record<string, TickStatus>>({});
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [typing, setTyping] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const markedRead = useRef(false);
  const typingTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    setConversation(conversations.find((c) => c.id === conversationId) ?? null);
  }, [conversations, conversationId]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setMessages([]);
    setStatuses({});
    setPendingTicks({});
    setNextBefore(null);
    markedRead.current = false;

    api<Conversation>(`/api/conversations/${conversationId}`)
      .then((conv) => {
        if (!cancelled) {
          setConversation(conv);
          upsertConversation(conv);
        }
      })
      .catch(() => {});

    api<MessagesPage>(`/api/conversations/${conversationId}/messages?limit=50`)
      .then((page) => {
        if (cancelled) return;
        setMessages(page.messages);
        setNextBefore(page.next_before);
        const map: Record<number, MessageStatusEvent[]> = {};
        for (const st of page.statuses ?? []) {
          (map[st.message_id] ??= []).push({
            ...st,
            conversation_id: conversationId,
          });
        }
        setStatuses(map);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [conversationId, user, upsertConversation]);

  const markRead = useCallback(() => {
    if (!user || markedRead.current) return;
    markedRead.current = true;
    api<{ unread_count: number }>(`/api/conversations/${conversationId}/read`, {
      method: "POST",
    })
      .then((res) => setUnread(conversationId, res.unread_count))
      .catch(() => {});
  }, [conversationId, user, setUnread]);

  useEffect(() => {
    markRead();
  }, [markRead]);

  useEffect(() => {
    return subscribe((envelope) => {
      switch (envelope.type) {
        case "message:new": {
          const msg = envelope.payload;
          if (msg.conversation_id !== conversationId) return;
          setMessages((prev) => {
            if (msg.temp_id) {
              const idx = prev.findIndex((m) => m.temp_id === msg.temp_id);
              if (idx !== -1) {
                const next = [...prev];
                next[idx] = msg;
                return next;
              }
            }
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          if (msg.temp_id) {
            setPendingTicks((prev) => {
              const { [msg.temp_id as string]: _drop, ...rest } = prev;
              return rest;
            });
          }
          if (user && msg.sender_id !== user.id && !msg.temp_id) {
            markedRead.current = false;
            markRead();
          }
          break;
        }
        case "message:status": {
          const st = envelope.payload;
          if (st.conversation_id !== conversationId) return;
          setStatuses((prev) => {
            const list = (prev[st.message_id] ?? []).filter(
              (r) => r.user_id !== st.user_id,
            );
            return { ...prev, [st.message_id]: [...list, st] };
          });
          break;
        }
        case "typing:start":
        case "typing:stop": {
          const p = envelope.payload;
          if (p.conversation_id !== conversationId || !user || p.user_id === user.id) {
            return;
          }
          if (envelope.type === "typing:stop") {
            if (typingTimers.current[p.user_id]) {
              clearTimeout(typingTimers.current[p.user_id]);
              delete typingTimers.current[p.user_id];
            }
            setTyping((prev) => {
              if (!(p.user_id in prev)) return prev;
              const next = { ...prev };
              delete next[p.user_id];
              return next;
            });
          } else {
            setTyping((prev) => ({ ...prev, [p.user_id]: Date.now() }));
            if (typingTimers.current[p.user_id]) {
              clearTimeout(typingTimers.current[p.user_id]);
            }
            typingTimers.current[p.user_id] = setTimeout(() => {
              setTyping((prev) => {
                if (!(p.user_id in prev)) return prev;
                const next = { ...prev };
                delete next[p.user_id];
                return next;
              });
            }, TYPING_TIMEOUT_MS);
          }
          break;
        }
        case "message:error": {
          const e = envelope.payload;
          const tempId = e.temp_id;
          if (tempId) {
            setPendingTicks((prev) => ({ ...prev, [tempId]: "failed" }));
          }
          break;
        }
        case "conversation:removed": {
          if (envelope.payload.conversation_id === conversationId) {
            router.replace("/chats");
          }
          break;
        }
      }
    });
  }, [subscribe, conversationId, user, markRead, router]);

  const loadOlder = useCallback(async () => {
    if (!nextBefore || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await api<MessagesPage>(
        `/api/conversations/${conversationId}/messages?before=${nextBefore}&limit=50`,
      );
      setMessages((prev) => [...page.messages, ...prev]);
      setNextBefore(page.next_before);
      setStatuses((prev) => {
        const next = { ...prev };
        for (const st of page.statuses ?? []) {
          const list = (next[st.message_id] ?? []).filter(
            (r) => r.user_id !== st.user_id,
          );
          next[st.message_id] = [
            ...list,
            { ...st, conversation_id: conversationId },
          ];
        }
        return next;
      });
    } catch {
      /* scroll retry */
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, nextBefore, loadingOlder]);

  function handleSend(text: string) {
    if (!user) return;
    const tempId = crypto.randomUUID();
    const optimistic: Message = {
      id: 0,
      temp_id: tempId,
      conversation_id: conversationId,
      sender_id: user.id,
      content: text,
      type: "text",
      reply_to_id: null,
      is_deleted: false,
      created_at: new Date().toISOString(),
      sender: user,
    };
    setMessages((prev) => [...prev, optimistic]);
    setPendingTicks((prev) => ({ ...prev, [tempId]: "sending" }));
    send({
      type: "message:new",
      payload: { temp_id: tempId, conversation_id: conversationId, content: text },
    });
  }

  function handleTyping(active: boolean) {
    if (!user) return;
    send({
      type: active ? "typing:start" : "typing:stop",
      payload: { conversation_id: conversationId },
    });
  }

  const typingNames = useMemo(() => {
    if (!conversation) return [];
    const now = Date.now();
    return Object.entries(typing)
      .filter(([, at]) => now - at < TYPING_TIMEOUT_MS)
      .map(([id]) => participantById(conversation, Number(id))?.display_name)
      .filter((name): name is string => Boolean(name));
  }, [typing, conversation]);

  if (!conversation || !user) {
    return (
      <div className="flex flex-1 items-center justify-center text-ink-muted">
        {loading ? "Loading conversation…" : "Conversation not found"}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <ChatHeader
        conversation={conversation}
        currentUser={user}
        onMenu={() => setGroupInfoOpen(true)}
      />
      <MessageList
        messages={messages}
        statuses={statuses}
        pendingTicks={pendingTicks}
        conversation={conversation}
        currentUserId={user.id}
        onReachTop={loadOlder}
      />
      {typingNames.length > 0 && <TypingIndicator names={typingNames} />}
      <MessageInput onSend={handleSend} onTyping={handleTyping} />
      {groupInfoOpen && (
        <GroupInfoModal
          conversation={conversation}
          currentUser={user}
          onClose={() => setGroupInfoOpen(false)}
        />
      )}
    </div>
  );
}