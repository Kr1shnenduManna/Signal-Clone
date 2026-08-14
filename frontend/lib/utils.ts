import type { Conversation, Message, User } from "./types";

export function conversationDisplayName(conv: Conversation, currentUserId: number): string {
  if (conv.type === "group") return conv.name ?? "Group";
  const other = conv.participants.find((p) => p.user.id !== currentUserId);
  return other?.user.display_name ?? other?.user.username ?? "Unknown";
}

export function otherParticipant(
  conv: Conversation,
  currentUserId: number,
): User | null {
  return conv.participants.find((p) => p.user.id !== currentUserId)?.user ?? null;
}

export function participantById(conv: Conversation, userId: number): User | null {
  return conv.participants.find((p) => p.user.id === userId)?.user ?? null;
}

export function isOwnMessage(message: Message, currentUserId: number): boolean {
  return message.sender_id === currentUserId;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatListTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86_400_000);
  if (d >= startOfToday) return formatTime(iso);
  if (d >= startOfYesterday) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}