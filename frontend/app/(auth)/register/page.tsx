"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const phone = phoneNumber.trim();
      await register({
        username: username.trim(),
        phone_number: phone,
        display_name: displayName.trim(),
      });
      router.push(`/verify-otp?phone=${encodeURIComponent(phone)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "rounded-lg border border-zinc-700 bg-[#262626] px-3 py-2.5 text-zinc-100 outline-none focus:border-[#2C6BED]";

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-zinc-800 bg-[#1f1f1f] p-8"
    >
      <h1 className="text-center text-lg font-semibold">Create account</h1>
      <label className="flex flex-col gap-1.5 text-sm text-zinc-400">
        Display name
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          autoFocus
          required
          className={inputCls}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm text-zinc-400">
        Username
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          autoComplete="username"
          className={inputCls}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm text-zinc-400">
        Phone number
        <input
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          required
          placeholder="+15550000"
          className={inputCls}
        />
      </label>
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-[#2C6BED] py-2.5 font-medium text-white transition hover:bg-[#2560d8] disabled:opacity-60"
      >
        {busy ? "Creating…" : "Continue"}
      </button>
      <p className="text-center text-sm text-zinc-400">
        Already have an account?{" "}
        <Link href="/login" className="text-[#5b8cff] hover:underline">
          Login
        </Link>
      </p>
    </form>
  );
}