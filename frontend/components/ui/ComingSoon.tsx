"use client";

import type { ReactNode } from "react";

type Props = {
  icon: ReactNode;
  title: string;
  blurb: string;
};

export default function ComingSoon({ icon, title, blurb }: Props) {
  return (
    <div className="flex h-full flex-1 flex-col items-center justify-center gap-4 bg-surface-chat text-ink-muted">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-input text-[#2c6bed]">
        {icon}
      </div>
      <div className="text-center">
        <p className="text-lg font-medium text-ink-primary">{title}</p>
        <p className="text-sm">{blurb}</p>
      </div>
    </div>
  );
}
