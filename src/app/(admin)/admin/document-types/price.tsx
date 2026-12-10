import { cn } from "@/lib/utils";

/**
 * Geist Mono has no peso glyph, so the symbol borrows the sans face while the
 * amount keeps the monospaced, tabular figures that line up down the column.
 */
export function Price({
  value,
  className,
}: {
  value: number | null;
  className?: string;
}) {
  const hasValue = value !== null && Number.isFinite(value);

  return (
    <span className={cn("tabular-nums", className)}>
      <span className="font-sans">₱</span>
      <span className="font-mono">
        {hasValue ? value.toLocaleString("en-PH") : "—"}
      </span>
    </span>
  );
}
