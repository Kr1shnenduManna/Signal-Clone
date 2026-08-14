"use client";

type Props = {
  names?: string[];
};

export default function TypingIndicator({ names = [] }: Props) {
  const label =
    names.length > 0
      ? `${names.join(", ")} ${names.length > 1 ? "are typing" : "is typing"}…`
      : "typing…";

  return (
    <div className="flex items-center gap-2 px-4 py-1.5">
      <div className="flex items-center gap-1 rounded-[18px] rounded-bl-[6px] bg-bubble-incoming px-3.5 py-2.5">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-secondary" style={{ animationDelay: "0ms" }} />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-secondary" style={{ animationDelay: "150ms" }} />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-secondary" style={{ animationDelay: "300ms" }} />
      </div>
      <span className="text-xs text-ink-muted">{label}</span>
    </div>
  );
}