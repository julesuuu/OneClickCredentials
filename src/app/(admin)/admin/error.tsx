"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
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
        The work queue, today’s pickups, and recent activity are
        unavailable right now. Try again — if it keeps failing, reload the
        page.
      </p>
      <Button onClick={retry}>Try again</Button>
    </section>
  );
}
