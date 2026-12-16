// Single source for status pill tints across admin and student areas
// (DESIGN.md Functional Status: translucent tint per stage, stage name always
// in words). Tints remain literal Tailwind palette utilities with hand-paired
// dark variants — the documented exception in DESIGN.md. Destructive tints
// use --destructive-text so text clears AA on the tint in both themes.
export const statusTintStyles: Record<string, string> = {
  Completed:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Ready:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Paid: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Complete:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Processing:
    "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  Scheduled:
    "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  Pending:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  Incomplete:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  Rejected:
    "border-destructive/25 bg-destructive/10 text-destructive-text",
  Cancelled:
    "border-destructive/25 bg-destructive/10 text-destructive-text",
  Failed: "border-destructive/25 bg-destructive/10 text-destructive-text",
  Declined:
    "border-destructive/25 bg-destructive/10 text-destructive-text",
  Overdue: "border-destructive/25 bg-destructive/10 text-destructive-text",
  "No-show": "border-destructive/25 bg-destructive/10 text-destructive-text",
  Refunded:
    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-400",
};
