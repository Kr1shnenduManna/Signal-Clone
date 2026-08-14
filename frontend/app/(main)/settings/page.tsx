"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import Avatar from "@/components/ui/Avatar";
import { IconBack } from "@/components/ui/icons";

function Row({ title, detail }: { title: string; detail: string }) {
  return (
    <button
      type="button"
      className="flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-surface-hover"
    >
      <span className="text-sm font-medium text-ink-primary">{title}</span>
      <span className="text-xs text-ink-muted">{detail}</span>
    </button>
  );
}

export default function SettingsPage() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <div className="flex h-full flex-1 flex-col bg-surface-chat">
      <header className="flex h-[60px] shrink-0 items-center gap-3 border-b border-border-panel bg-surface-header px-4">
        <Link
          href="/chats"
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
        >
          <IconBack size={20} />
        </Link>
        <span className="text-base font-semibold text-ink-primary">Settings</span>
      </header>
      <div className="flex-1 overflow-y-auto">
        <div className="flex items-center gap-4 border-b border-border-panel px-5 py-5">
          <Avatar src={user.avatar_url} name={user.display_name} size={64} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-ink-primary">
              {user.display_name}
            </p>
            <p className="truncate text-sm text-ink-secondary">
              @{user.username}
              {user.phone_number ? ` · ${user.phone_number}` : ""}
            </p>
          </div>
        </div>
        <div className="py-2">
          <Row title="Account" detail="Coming soon" />
          <Row title="Privacy" detail="Coming soon" />
          <Row title="Linked devices" detail="Coming soon" />
          <Row title="Calls" detail="Coming soon" />
          <Row title="Stories" detail="Coming soon" />
        </div>
        <div className="px-5 py-4">
          <button
            type="button"
            onClick={() => logout()}
            className="w-full rounded-lg bg-surface-input py-3 text-sm font-medium text-red-400 transition hover:bg-surface-hover"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}