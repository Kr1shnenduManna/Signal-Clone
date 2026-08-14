"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? "/chats" : "/login");
  }, [loading, user, router]);

  return (
    <div className="flex flex-1 items-center justify-center bg-[#121212] text-zinc-400">
      Loading…
    </div>
  );
}