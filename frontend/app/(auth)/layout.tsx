import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center bg-[#121212] px-4 text-zinc-100">
      <div className="mb-10 flex flex-col items-center gap-2">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2C6BED] text-xl font-bold text-white">
          S
        </div>
        <span className="text-xl font-semibold">Signal Clone</span>
      </div>
      {children}
    </div>
  );
}