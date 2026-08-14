"use client";

import { useState, type FormEvent } from "react";
import Modal from "@/components/ui/Modal";
import { api } from "@/lib/api";
import type { Conversation, User, UserSearchResult } from "@/lib/types";
import ContactListItem from "./ContactListItem";
import { IconSearch } from "@/components/ui/icons";

type Props = {
  open: boolean;
  onClose: () => void;
  onAdded: () => void;
  onStartChat: (user: User) => void;
};

export default function AddContactModal({
  open,
  onClose,
  onAdded,
  onStartChat,
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);

  async function doSearch(e?: FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSearched(true);
      return;
    }
    setBusy(true);
    try {
      setResults(await api<UserSearchResult[]>(`/api/contacts/search?q=${encodeURIComponent(q)}`));
      setSearched(true);
    } catch {
      setResults([]);
    } finally {
      setBusy(false);
    }
  }

  async function addContact(user: User) {
    await api(`/api/contacts`, {
      method: "POST",
      body: JSON.stringify({ contact_username: user.username }),
    });
    onAdded();
    setResults((prev) => prev.map((r) => (r.id === user.id ? { ...r, is_contact: true } : r)));
  }

  function message(user: User) {
    onStartChat(user);
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a contact">
      <form onSubmit={doSearch} className="mb-3 flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-full bg-surface-input px-4 py-2 text-ink-muted focus-within:text-ink-secondary">
          <IconSearch size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or username"
            className="w-full bg-transparent text-sm text-ink-primary outline-none placeholder:text-ink-muted"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-[#2c6bed] px-4 py-2 text-sm font-medium text-white hover:bg-[#2560d8] disabled:opacity-60"
        >
          {busy ? "…" : "Search"}
        </button>
      </form>

      {searched && results.length === 0 && (
        <p className="py-4 text-center text-sm text-ink-muted">No users found</p>
      )}

      {results.length > 0 && (
        <ul className="-mx-5 max-h-72 overflow-y-auto px-0">
          {results.map((r) => (
            <ContactListItem
              key={r.id}
              user={r}
              isContact={r.is_contact}
              onMessage={message}
              onAdd={addContact}
            />
          ))}
        </ul>
      )}
    </Modal>
  );
}