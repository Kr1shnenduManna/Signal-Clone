"use client";

import { useState } from "react";

const PALETTE = [
  "#2560d8",
  "#6a4fd8",
  "#b04a8f",
  "#1e8449",
  "#b9770e",
  "#c0392b",
  "#5d6d7e",
  "#0f7a7a",
  "#8e44ad",
  "#7d6608",
];

function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

type AvatarProps = {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
  rounded?: string;
};

export default function Avatar({
  src,
  name,
  size = 48,
  className = "",
  rounded = "rounded-full",
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.36) };

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        style={style}
        onError={() => setFailed(true)}
        className={`${rounded} shrink-0 object-cover ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      style={{ ...style, backgroundColor: colorFor(name) }}
      className={`${rounded} flex shrink-0 select-none items-center justify-center font-medium text-white ${className}`}
    >
      {initialsFor(name)}
    </div>
  );
}