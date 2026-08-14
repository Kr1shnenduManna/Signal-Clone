"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Conversation, User } from "@/lib/types";
import {
  conversationDisplayName,
  formatListTime,
  isOwnMessage,
} from "@/lib/utils";
import { usePresence } from "@/contexts/PresenceContext";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";

type Props = {
  conversation: Conversation;
  currentUser: User;
};

export default function ConversationListItem({ conversation, currentUser }: Props) {
  const pathname = usePathname();
  const active = pathname === `/chats/${conversation.id}`;
  const { getPresence } = usePresence();
  const name = conversationDisplayName(conversation, currentUser.id);
  const other =
    conversation.type === "direct"
      ? conversation.participants.find((p) => p.user.id !== currentUser.id)
      : undefined;
  const live = other ? getPresence(other.user.id) : null;
  const isOnline =
    conversation.type === "direct" &&
    (live ? live.is_online : other?.user.is_online ?? false);
  const avatarUrl =
    conversation.type === "group"
      ? conversation.avatar_url
      : other?.user.avatar_url ?? null;

  const last = conversation.last_message;
  let preview = "No messages yet";
  if (last) {
    if (last.is_deleted) {
      preview = "Message deleted";
    } else {
      const sender = last.sender;
      const prefix =
        last.sender_id === currentUser.id
          ? "You: "
          : conversation.type === "group" && sender
            ? `${sender.display_name.split(" ")[0]}: `
            : "";
      preview = `${prefix}${last.content}`;
    }
  }

  return (
    <Link
      href={`/chats/${conversation.id}`}
      className={`flex items-center gap-3 px-4 py-3 transition-colors ${
        active ? "bg-[#2c6bed]/20" : "hover:bg-surface-hover"
      }`}
    >
      <div className="relative shrink-0">
        <Avatar src={avatarUrl} name={name} size={48} className="rounded-full" />
        {isOnline && (
          <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-surface-sidebar bg-[#22c55e]" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium text-ink-primary">{name}</span>
          <span className="shrink-0 text-[11px] text-ink-muted">
            {conversation.last_message ? formatListTime(conversation.last_message.created_at) : ""}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span
            className={`truncate text-sm ${
              conversation.unread_count > 0
                ? "text-ink-primary"
                : "text-ink-secondary"
            }`}
          >
            {preview}
          </span>
          <span className="shrink-0">
            <Badge count={conversation.unread_count} />
          </span>
        </div>
      </div>
    </Link>
  );
}