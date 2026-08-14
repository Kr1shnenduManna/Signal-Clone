"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

function VerifyForm() {
  const { verifyOtp } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const phone = params.get("phone") ?? "";
  const [otp, setOtp] = useState("000000");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyOtp(phone, otp);
      router.replace("/chats");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-zinc-800 bg-[#1f1f1f] p-8"
    >
      <h1 className="text-center text-lg font-semibold">Verify your number</h1>
      <p className="text-center text-sm text-zinc-400">
        Enter the one-time code sent to{" "}
        <span className="text-zinc-200">{phone}</span>. For this demo the code is{" "}
        <span className="font-mono text-[#5b8cff]">000000</span>.
      </p>
      <label className="flex flex-col gap-1.5 text-sm text-zinc-400">
        One-time code
        <input
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          required
          inputMode="numeric"
          className="rounded-lg border border-zinc-700 bg-[#262626] px-3 py-2.5 text-center font-mono text-xl tracking-[0.5em] text-zinc-100 outline-none focus:border-[#2C6BED]"
        />
      </label>
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-[#2C6BED] py-2.5 font-medium text-white transition hover:bg-[#2560d8] disabled:opacity-60"
      >
        {busy ? "Verifying…" : "Verify"}
      </button>
      <p className="text-center text-sm text-zinc-400">
        <Link href="/register" className="text-[#5b8cff] hover:underline">
          Use a different number
        </Link>
      </p>
    </form>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={null}>
      <VerifyForm />
    </Suspense>
  );
}