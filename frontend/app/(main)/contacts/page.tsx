"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useConversations } from "@/contexts/ConversationsContext";
import { api } from "@/lib/api";
import type { Contact, Conversation, User } from "@/lib/types";
import AddContactModal from "@/components/contacts/AddContactModal";
import ContactListItem from "@/components/contacts/ContactListItem";
import NewGroupModal from "@/components/contacts/NewGroupModal";
import { IconBack, IconPlus, IconUsers } from "@/components/ui/icons";
import Avatar from "@/components/ui/Avatar";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const { upsertConversation } = useConversations();
  const router = useRouter();

  const load = useCallback(() => {
    api<Contact[]>("/api/contacts")
      .then(setContacts)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function startChat(user: User) {
    const conv = await api<Conversation>("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ type: "direct", participant_ids: [user.id] }),
    });
    upsertConversation(conv);
    router.push(`/chats/${conv.id}`);
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-[60px] shrink-0 items-center gap-3 border-b border-border-panel bg-surface-header px-3">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
        >
          <IconBack size={22} />
        </button>
        <h1 className="flex-1 text-[16px] font-medium text-ink-primary">
          Contacts
        </h1>
        <button
          type="button"
          aria-label="New group"
          onClick={() => setGroupModalOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
        >
          <IconUsers size={20} />
        </button>
        <button
          type="button"
          aria-label="Add contact"
          onClick={() => setModalOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
        >
          <IconPlus size={20} />
        </button>
      </header>

      {loading ? (
        <div className="flex flex-1 items-center justify-center text-ink-muted">
          Loading contacts…
        </div>
      ) : contacts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 px-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#2c6bed]/20 text-[#2c6bed]">
            <IconPlus size={24} />
          </div>
          <p className="text-[15px] font-medium text-ink-primary">
            No contacts yet
          </p>
          <p className="text-sm text-ink-muted">
            Add people to start messaging them.
          </p>
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto py-2">
          {contacts.map((c) => (
            <ContactListItem
              key={c.id}
              user={c.user}
              isContact
              onMessage={startChat}
              onAdd={() => {}}
            />
          ))}
        </ul>
      )}

      <AddContactModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAdded={load}
        onStartChat={startChat}
      />
      <NewGroupModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        onCreated={upsertConversation}
      />
    </div>
  );
}