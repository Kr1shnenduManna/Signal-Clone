type BadgeProps = {
  count: number;
  muted?: boolean;
};

export default function Badge({ count, muted = false }: BadgeProps) {
  if (count <= 0) return null;
  const label = count > 99 ? "99+" : String(count);
  return (
    <span
      className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white ${
        muted ? "bg-ink-muted" : "bg-[#2c6bed]"
      }`}
    >
      {label}
    </span>
  );
}