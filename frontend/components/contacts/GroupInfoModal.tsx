"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Conversation, User, UserSearchResult } from "@/lib/types";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";
import { IconPlus, IconX } from "@/components/ui/icons";

type Props = {
  conversation: Conversation;
  currentUser: User;
  onClose: () => void;
};

export default function GroupInfoModal({ conversation, currentUser, onClose }: Props) {
  const isAdmin =
    conversation.participants.find((p) => p.user.id === currentUser.id)?.role ===
    "admin";
  const memberIds = new Set(conversation.participants.map((p) => p.user.id));

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(
    async (q: string) => {
      setQuery(q);
      if (!isAdmin) return;
      setSearching(true);
      try {
        const list = await api<UserSearchResult[]>(
          `/api/contacts/search?q=${encodeURIComponent(q)}`,
        );
        setResults(list.filter((u) => !memberIds.has(u.id)));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    },
    [isAdmin, memberIds],
  );

  useEffect(() => {
    search("");
  }, [search]);

  async function addMember(user: User) {
    if (!isAdmin || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/conversations/${conversation.id}/members`, {
        method: "POST",
        body: JSON.stringify({ user_id: user.id }),
      });
      setQuery("");
      setResults([]);
    } catch {
      setError("Couldn't add member");
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(user: User) {
    if (!isAdmin || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/conversations/${conversation.id}/members/${user.id}`, {
        method: "DELETE",
      });
    } catch {
      setError("Couldn't remove member");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={conversation.name ?? "Group"} maxWidth="max-w-lg">
      <div className="flex items-center gap-3 px-1 pb-3">
        <Avatar src={conversation.avatar_url} name={conversation.name ?? "Group"} size={48} />
        <div>
          <p className="text-sm font-medium text-ink-primary">{conversation.name}</p>
          <p className="text-xs text-ink-secondary">
            {conversation.participants.length} members
          </p>
        </div>
      </div>

      <p className="px-1 pb-1.5 text-xs font-medium uppercase tracking-wide text-ink-muted">
        Members
      </p>
      <ul className="max-h-[240px] space-y-0.5 overflow-y-auto">
        {conversation.participants.map((p) => {
          const isSelf = p.user.id === currentUser.id;
          const removable = isAdmin && p.role === "member" && !isSelf;
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-hover">
              <Avatar src={p.user.avatar_url} name={p.user.display_name} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-primary">
                  {p.user.display_name}
                  {isSelf && <span className="text-ink-muted"> (you)</span>}
                </p>
                <p className="truncate text-xs text-ink-secondary">@{p.user.username}</p>
              </div>
              {p.role === "admin" ? (
                <span className="rounded-full bg-surface-input px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                  admin
                </span>
              ) : removable ? (
                <button
                  type="button"
                  aria-label={`Remove ${p.user.display_name}`}
                  onClick={() => removeMember(p.user)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-active hover:text-red-400"
                >
                  <IconX size={16} />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>

      {isAdmin && (
        <div className="mt-4 border-t border-border-panel pt-4">
          <div className="flex items-center gap-2">
            <input
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Add members — search by name or @username"
              className="min-w-0 flex-1 rounded-full border border-transparent bg-surface-input px-4 py-2.5 text-sm text-ink-primary outline-none placeholder:text-ink-muted focus:border-border-panel"
            />
          </div>
          {results.length > 0 && (
            <ul className="mt-2 max-h-[180px] space-y-0.5 overflow-y-auto">
              {results.map((u) => (
                <li
                  key={u.id}
                  className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-hover"
                >
                  <Avatar src={u.avatar_url} name={u.display_name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {u.display_name}
                    </p>
                    <p className="truncate text-xs text-ink-secondary">@{u.username}</p>
                  </div>
                  <Button variant="ghost" onClick={() => addMember(u)} disabled={busy}>
                    <IconPlus size={14} /> Add
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {searching && <p className="px-1 pt-2 text-xs text-ink-muted">Searching…</p>}
          {!searching && query.trim() !== "" && results.length === 0 && (
            <p className="px-1 pt-2 text-xs text-ink-muted">
              No one new found.
            </p>
          )}
        </div>
      )}

      {error && <p className="px-1 pt-2 text-xs text-red-400">{error}</p>}

      <div className="mt-4 flex justify-end">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}