"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PageError({
  unstable_retry: retry,
}: {
  unstable_retry: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-3xl font-semibold tracking-tight">
        This page couldn’t load
      </h1>
      <p className="text-muted-foreground">
        Try loading the page again or return to the home page.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={retry}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  );
}
