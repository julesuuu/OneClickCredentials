"use client";

import { Button } from "@/components/ui/button";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <section className="space-y-3">
      <h1 className="text-xl font-semibold">Could not load workspace</h1>
      <p>The latest records are unavailable.</p>
      <Button onClick={reset}>Try again</Button>
    </section>
  );
}
