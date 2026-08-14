"use client";

import { useEffect, useRef, useState } from "react";
import { IconEmoji, IconMic, IconPlus, IconSend } from "@/components/ui/icons";

type Props = {
  onSend: (text: string) => void;
  onTyping?: (typing: boolean) => void;
  disabled?: boolean;
};

export default function MessageInput({ onSend, onTyping, disabled = false }: Props) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  function submit() {
    const value = text.trim();
    if (!value) return;
    onSend(value);
    setText("");
  }

  function onChange(value: string) {
    setText(value);
    const hasText = value.trim().length > 0;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    onTyping?.(hasText);
    typingTimer.current = setTimeout(() => onTyping?.(false), 2000);
  }

  return (
    <form
      className="flex items-end gap-2 px-4 pb-3 pt-0.5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <button
        type="button"
        aria-label="Attach"
        disabled={disabled}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-secondary transition hover:text-ink-primary disabled:opacity-50"
      >
        <IconPlus size={22} />
      </button>

      <div className="relative min-w-0 flex-1">
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Message"
          className="max-h-[120px] w-full resize-none rounded-[20px] border border-transparent bg-surface-input py-2.5 pl-4 pr-11 text-sm text-ink-primary caret-[#2c6bed] outline-none transition placeholder:text-ink-muted focus:border-border-panel"
        />
        <button
          type="button"
          aria-label="Emoji"
          disabled={disabled}
          className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center text-ink-secondary transition hover:text-ink-primary disabled:opacity-50"
        >
          <IconEmoji size={22} />
        </button>
      </div>

      <button
        type="submit"
        aria-label={text.trim() ? "Send message" : "Record voice"}
        disabled={disabled}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition disabled:opacity-50 ${
          text.trim()
            ? "bg-[#2c6bed] text-white hover:bg-[#2560d8]"
            : "text-ink-secondary hover:text-ink-primary"
        }`}
      >
        {text.trim() ? <IconSend size={20} /> : <IconMic size={20} />}
      </button>
    </form>
  );
}