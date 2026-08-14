"use client";

import type { User } from "@/lib/types";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";

type Props = {
  user: User;
  isContact: boolean;
  onMessage: (user: User) => void;
  onAdd: (user: User) => void;
};

export default function ContactListItem({ user, isContact, onMessage, onAdd }: Props) {
  const subtitle = user.status_message || `@${user.username}`;
  return (
    <li className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover">
      <Avatar src={user.avatar_url} name={user.display_name} size={44} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-medium text-ink-primary">
          {user.display_name}
        </span>
        <span className="truncate text-sm text-ink-secondary">{subtitle}</span>
      </div>
      {isContact ? (
        <Button variant="primary" onClick={() => onMessage(user)}>
          Message
        </Button>
      ) : (
        <Button variant="ghost" onClick={() => onAdd(user)}>
          Add
        </Button>
      )}
    </li>
  );
}