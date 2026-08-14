"use client";

import type { Conversation, Message } from "@/lib/types";
import { formatTime, isOwnMessage, participantById } from "@/lib/utils";
import { IconCheck, IconCheckAll, IconClock } from "@/components/ui/icons";

export type TickStatus = "sending" | "sent" | "delivered" | "read" | "failed";

function Ticks({ status }: { status: TickStatus }) {
  if (status === "sending") return <IconClock size={12} className="text-white/60" />;
  if (status === "failed") return <IconClock size={12} className="text-red-300" />;
  if (status === "sent") return <IconCheck size={12} />;
  if (status === "delivered") return <IconCheckAll size={12} />;
  return <IconCheckAll size={12} filled />;
}

function cornerClasses({
  isOwn,
  first,
  last,
}: {
  isOwn: boolean;
  first: boolean;
  last: boolean;
}): string {
  const base = "rounded-[18px]";
  if (first && last) return base;
  if (isOwn) {
    if (first) return `${base} rounded-tr-[6px]`;
    if (last) return `${base} rounded-br-[6px]`;
    return `${base} rounded-tr-[6px] rounded-br-[6px]`;
  }
  if (first) return `${base} rounded-tl-[6px]`;
  if (last) return `${base} rounded-bl-[6px]`;
  return `${base} rounded-tl-[6px] rounded-bl-[6px]`;
}

type Props = {
  message: Message;
  conversation: Conversation;
  currentUserId: number;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showSenderName: boolean;
  tick?: TickStatus;
};

export default function MessageBubble({
  message,
  conversation,
  currentUserId,
  isFirstInGroup,
  isLastInGroup,
  showSenderName,
  tick,
}: Props) {
  const own = isOwnMessage(message, currentUserId);
  const senderName = showSenderName
    ? participantById(conversation, message.sender_id)?.display_name
    : null;

  const corners = cornerClasses({ isOwn: own, first: isFirstInGroup, last: isLastInGroup });

  return (
    <div
      className={`flex w-full flex-col ${
        own ? "items-end" : "items-start"
      } ${isFirstInGroup ? "mt-2.5" : "mt-[2px]"}`}
    >
      {senderName && (
        <span className="mb-1 px-3 text-xs font-medium text-ink-secondary">
          {senderName}
        </span>
      )}
      <div
        className={`relative max-w-[75%] px-3 py-1.5 ${corners} ${
          own
            ? "bg-bubble-outgoing text-white"
            : "bg-bubble-incoming text-ink-primary"
        }`}
      >
        <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.4]">
          {message.content}
        </p>
        {isLastInGroup && (
          <span className="float-right ml-2 mt-1 flex items-center gap-0.5 text-[10px] leading-none text-white/55">
            {own && tick && <Ticks status={tick} />}
            <span>{formatTime(message.created_at)}</span>
          </span>
        )}
      </div>
    </div>
  );
}