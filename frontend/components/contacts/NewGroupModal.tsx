"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { Contact, Conversation } from "@/lib/types";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";
import { IconCheck, IconX } from "@/components/ui/icons";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (conversation: Conversation) => void;
};

export default function NewGroupModal({ open, onClose, onCreated }: Props) {
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setContacts([]);
    setSelected(new Set());
    setName("");
    setError(null);
    api<Contact[]>("/api/contacts")
      .then(setContacts)
      .catch(() => setError("Couldn't load your contacts"));
  }, [open]);

  const toggle = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  async function create() {
    if (selected.size < 2 || !name.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      const conv = await api<Conversation>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({
          type: "group",
          name: name.trim(),
          participant_ids: [...selected],
        }),
      });
      onCreated(conv);
      onClose();
      router.push(`/chats/${conv.id}`);
    } catch {
      setError("Couldn't create the group");
    } finally {
      setCreating(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New group" maxWidth="max-w-lg">
      <div className="space-y-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Group name"
          className="w-full rounded-full border border-transparent bg-surface-input px-4 py-2.5 text-sm text-ink-primary outline-none placeholder:text-ink-muted focus:border-border-panel"
        />

        <p className="px-1 text-xs text-ink-secondary">
          Select {Math.max(0, 2 - selected.size)} more contact
          {2 - selected.size === 1 ? "" : "s"}
        </p>

        <ul className="max-h-[300px] space-y-0.5 overflow-y-auto">
          {contacts.map(({ user }) => {
            const isSelected = selected.has(user.id);
            return (
              <li key={user.id}>
                <button
                  type="button"
                  onClick={() => toggle(user.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition ${
                    isSelected ? "bg-[#2c6bed]/15" : "hover:bg-surface-hover"
                  }`}
                >
                  <Avatar src={user.avatar_url} name={user.display_name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {user.display_name}
                    </p>
                    <p className="truncate text-xs text-ink-secondary">@{user.username}</p>
                  </div>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      isSelected ? "bg-[#2c6bed] text-white" : "bg-surface-input text-ink-muted"
                    }`}
                  >
                    {isSelected ? <IconCheck size={12} /> : <IconX size={12} />}
                  </span>
                </button>
              </li>
            );
          })}
          {contacts.length === 0 && (
            <li className="px-1 py-6 text-center text-sm text-ink-muted">
              No contacts yet — add some first.
            </li>
          )}
        </ul>

        {error && <p className="px-1 text-xs text-red-400">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={create}
            disabled={selected.size < 2 || !name.trim() || creating}
          >
            {creating ? "Creating…" : "Create group"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}