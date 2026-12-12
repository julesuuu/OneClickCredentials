import Link from "next/link";

import type { HelpGuideId } from "@/app/help/guide-data";

/**
 * Floating "?" help button. Links to the public student help page,
 * preselecting a guide when one is given.
 */
export function HelpButton({ guide }: { guide?: HelpGuideId }) {
  return (
    <Link
      href={guide ? `/help?guide=${guide}` : "/help"}
      aria-label="Help"
      title="Help"
      className="group fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:right-5 sm:bottom-5"
    >
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-full bg-foreground text-lg font-semibold text-background shadow-md transition-colors group-hover:bg-foreground/90"
      >
        ?
      </span>
    </Link>
  );
}
