"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useConversations } from "@/contexts/ConversationsContext";
import Sidebar from "@/components/layout/Sidebar";

export default function MainLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { conversations } = useConversations();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex flex-1 items-center justify-center bg-surface-sidebar text-ink-muted">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden bg-surface-sidebar">
      <Sidebar conversations={conversations} currentUser={user} />
      <main className="flex h-full min-w-0 flex-1 flex-col bg-surface-chat">
        {children}
      </main>
    </div>
  );
}