"use client";

import { useRouter } from "next/navigation";
import type { Conversation, User } from "@/lib/types";
import { conversationDisplayName, otherParticipant } from "@/lib/utils";
import { usePresence } from "@/contexts/PresenceContext";
import Avatar from "@/components/ui/Avatar";
import {
  IconEllipsis,
  IconPhone,
  IconSearch,
  IconVideo,
} from "@/components/ui/icons";

type Props = {
  conversation: Conversation;
  currentUser: User;
  onMenu?: () => void;
};

export default function ChatHeader({ conversation, currentUser, onMenu }: Props) {
  const router = useRouter();
  const { getPresence } = usePresence();
  const name = conversationDisplayName(conversation, currentUser.id);
  const other = otherParticipant(conversation, currentUser.id);
  const avatarUrl =
    conversation.type === "group"
      ? conversation.avatar_url
      : other?.avatar_url ?? null;

  const live = other ? getPresence(other.id) : null;
  const isOnline = live ? live.is_online : other?.is_online ?? false;
  const lastSeen = live?.last_seen_at ?? other?.last_seen_at ?? null;

  let subtitle: string;
  if (conversation.type === "group") {
    subtitle = `${conversation.participants.length} members`;
  } else if (isOnline) {
    subtitle = "online";
  } else if (lastSeen) {
    const seen = new Date(lastSeen);
    const mins = Math.floor((Date.now() - seen.getTime()) / 60_000);
    if (mins < 1) subtitle = "last seen just now";
    else if (mins < 60) subtitle = `last seen ${mins}m ago`;
    else if (mins < 60 * 24) subtitle = `last seen ${Math.floor(mins / 60)}h ago`;
    else subtitle = `last seen ${Math.floor(mins / (60 * 24))}d ago`;
  } else {
    subtitle = "";
  }

  return (
    <header className="flex h-[60px] shrink-0 items-center gap-3 border-b border-border-panel bg-surface-header px-4">
      <Avatar src={avatarUrl} name={name} size={36} />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-base font-semibold leading-tight text-ink-primary">
          {name}
        </span>
        <span className="truncate text-xs text-ink-secondary">{subtitle}</span>
      </div>
      <div className="ml-auto flex items-center gap-4 text-zinc-500">
        <button
          type="button"
          aria-label="Voice call"
          onClick={() => router.push("/calls")}
          className="transition hover:text-ink-primary"
        >
          <IconVideo size={20} />
        </button>
        <button
          type="button"
          aria-label="Video call"
          onClick={() => router.push("/calls")}
          className="transition hover:text-ink-primary"
        >
          <IconPhone size={20} />
        </button>
        <button type="button" aria-label="Search in chat" className="transition hover:text-ink-primary">
          <IconSearch size={20} />
        </button>
        <button
          type="button"
          aria-label="More options"
          onClick={onMenu}
          className="transition hover:text-ink-primary"
        >
          <IconEllipsis size={20} />
        </button>
      </div>
    </header>
  );
}