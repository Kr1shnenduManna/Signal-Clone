"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

const DEMO_USERS = ["alice", "bob", "carol"];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(username.trim());
      router.replace("/chats");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-zinc-800 bg-[#1f1f1f] p-8"
    >
      <h1 className="text-center text-lg font-semibold">Login</h1>
      <label className="flex flex-col gap-1.5 text-sm text-zinc-400">
        Username
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
          autoComplete="username"
          required
          className="rounded-lg border border-zinc-700 bg-[#262626] px-3 py-2.5 text-zinc-100 outline-none focus:border-[#2C6BED]"
        />
      </label>
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-[#2C6BED] py-2.5 font-medium text-white transition hover:bg-[#2560d8] disabled:opacity-60"
      >
        {busy ? "Logging in…" : "Login"}
      </button>
      <p className="text-center text-sm text-zinc-400">
        New here?{" "}
        <Link href="/register" className="text-[#5b8cff] hover:underline">
          Create an account
        </Link>
      </p>
      <div className="border-t border-zinc-800 pt-4">
        <p className="mb-2 text-xs text-zinc-500">Demo accounts</p>
        <div className="flex flex-wrap gap-2">
          {DEMO_USERS.map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => {
                setUsername(u);
                setError(null);
              }}
              className="rounded-full border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:border-[#2C6BED] hover:text-[#5b8cff]"
            >
              {u}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}