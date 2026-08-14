"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Conversation, User } from "@/lib/types";
import { conversationDisplayName } from "@/lib/utils";
import Avatar from "@/components/ui/Avatar";
import ConversationListItem from "./ConversationListItem";
import { IconImage, IconPencil, IconPhone, IconSearch } from "@/components/ui/icons";

type Props = {
  conversations: Conversation[];
  currentUser: User;
};

export default function Sidebar({ conversations, currentUser }: Props) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      conversationDisplayName(c, currentUser.id).toLowerCase().includes(q),
    );
  }, [conversations, query, currentUser.id]);

  return (
    <aside className="flex h-full w-[330px] shrink-0 flex-col border-r border-border-panel bg-surface-sidebar">
      <header className="flex h-[60px] shrink-0 items-center gap-2 px-4">
        <Link href="/settings" aria-label="Settings">
          <Avatar name={currentUser.display_name} src={currentUser.avatar_url} size={32} />
        </Link>
        <label className="flex h-9 flex-1 items-center gap-2 rounded-full bg-surface-input px-4 text-ink-muted focus-within:text-ink-secondary">
          <IconSearch size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-sm text-ink-primary outline-none placeholder:text-ink-muted"
          />
        </label>
        <Link
          href="/calls"
          aria-label="Calls"
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
        >
          <IconPhone size={18} />
        </Link>
        <Link
          href="/stories"
          aria-label="Stories"
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
        >
          <IconImage size={18} />
        </Link>
        <Link
          href="/contacts"
          aria-label="New conversation"
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
        >
          <IconPencil size={20} />
        </Link>
      </header>

      <nav className="flex-1 overflow-y-auto py-1.5">
        {filtered.map((conversation) => (
          <ConversationListItem
            key={conversation.id}
            conversation={conversation}
            currentUser={currentUser}
          />
        ))}
        {filtered.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-ink-muted">No conversations</p>
        )}
      </nav>
    </aside>
  );
}