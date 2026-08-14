"use client";

export default function ChatsPage() {
  return (
    <div className="flex h-full flex-1 flex-col items-center justify-center gap-4 bg-surface-chat text-ink-muted">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-input text-3xl font-bold text-[#2c6bed]">
        S
      </div>
      <div className="text-center">
        <p className="text-lg font-medium text-ink-secondary">Select a chat</p>
        <p className="text-sm">
          Choose a conversation from the left to start messaging.
        </p>
      </div>
    </div>
  );
}