"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Conversation, Message, MessageStatusEvent } from "@/lib/types";
import MessageBubble, { type TickStatus } from "./MessageBubble";
import { conversationDisplayName, isOwnMessage } from "@/lib/utils";

type Props = {
  messages: Message[];
  statuses: Record<number, MessageStatusEvent[]>;
  pendingTicks: Record<string, TickStatus>;
  conversation: Conversation;
  currentUserId: number;
  onReachTop?: () => void;
};

const GROUP_GAP_MS = 10 * 60_000;

function tickFor(
  message: Message,
  statuses: Record<number, MessageStatusEvent[]>,
  pendingTicks: Record<string, TickStatus>,
  conversation: Conversation,
  currentUserId: number,
): TickStatus | undefined {
  if (message.temp_id && pendingTicks[message.temp_id]) {
    return pendingTicks[message.temp_id];
  }
  if (!isOwnMessage(message, currentUserId)) return undefined;

  const others = conversation.participants.filter(
    (p) => p.user.id !== currentUserId,
  );
  const rows = statuses[message.id] ?? [];
  let readCount = 0;
  let deliveredCount = 0;
  for (const other of others) {
    const row = rows.find((r) => r.user_id === other.user.id);
    if (!row) continue;
    if (row.status === "read") readCount += 1;
    else if (row.status === "delivered") deliveredCount += 1;
  }
  if (others.length > 0 && readCount >= others.length) return "read";
  if (others.length > 0 && readCount + deliveredCount >= others.length) {
    return "delivered";
  }
  return "sent";
}

export default function MessageList({
  messages,
  statuses,
  pendingTicks,
  conversation,
  currentUserId,
  onReachTop,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const groups = useMemo(() => {
    const result: Message[][] = [];
    for (const message of messages) {
      const lastGroup = result[result.length - 1];
      const prev = lastGroup?.[lastGroup.length - 1];
      if (
        prev &&
        prev.sender_id === message.sender_id &&
        new Date(message.created_at).getTime() - new Date(prev.created_at).getTime() <
          GROUP_GAP_MS
      ) {
        lastGroup.push(message);
      } else {
        result.push([message]);
      }
    }
    return result;
  }, [messages]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 40;
    if (el.scrollTop < 40 && onReachTop) onReachTop();
  }

  const conversationName = conversationDisplayName(conversation, currentUserId);

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3"
    >
      <div className="mt-auto flex flex-col">
        {groups.map((group) =>
          group.map((message, mi) => {
            const own = isOwnMessage(message, currentUserId);
            return (
              <MessageBubble
                key={message.temp_id ?? message.id}
                message={message}
                conversation={conversation}
                currentUserId={currentUserId}
                isFirstInGroup={mi === 0}
                isLastInGroup={mi === group.length - 1}
                showSenderName={!own && conversation.type === "group" && mi === 0}
                tick={
                  own
                    ? tickFor(message, statuses, pendingTicks, conversation, currentUserId)
                    : undefined
                }
              />
            );
          }),
        )}
        {messages.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-muted">
            No messages with {conversationName} yet.
          </p>
        )}
      </div>
    </div>
  );
}