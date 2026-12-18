"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    console.error(error);
    headingRef.current?.focus();
  }, [error]);

  return (
    <section role="alert" className="space-y-3">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-xl font-semibold outline-none"
      >
        Dashboard couldn’t be loaded
      </h1>
      <p>
        The latest counts, today’s pickups, and recent activity are
        unavailable right now. Try again — if it keeps failing, reload the
        page.
      </p>
      <Button onClick={reset}>Try again</Button>
    </section>
  );
}
