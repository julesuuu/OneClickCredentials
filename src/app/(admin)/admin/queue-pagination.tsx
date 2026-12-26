"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { queuePageNumber, updateWorkspaceParams } from "./workspace-links";

export function updateFilters(values: Record<string, string | null>) {
  updateWorkspaceParams({ ...values, page: null });
}

export function useQueueSearch() {
  const params = useSearchParams();
  const value = params.get("q") ?? "";
  const [search, setSearch] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(value), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return {
    page: queuePageNumber(params.get("page")),
    search,
    searching: search !== value,
  };
}

interface QueuePaginationProps {
  page: number;
  hasNext: boolean;
  empty: boolean;
}

export function QueuePagination({
  page,
  hasNext,
  empty,
}: QueuePaginationProps) {
  if (page === 1 && !hasNext) return null;
  function go(next: number) {
    updateWorkspaceParams({ page: next === 1 ? null : String(next) });
    document.querySelector<HTMLElement>("main h1")?.focus();
  }
  return (
    <nav
      aria-label="Results pages"
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <Button
        variant="outline"
        size="sm"
        className="min-h-11"
        disabled={page === 1}
        onClick={() => go(empty ? 1 : page - 1)}
      >
        {empty ? "First page" : "Previous"}
      </Button>
      <span className="text-sm tabular-nums" aria-live="polite">
        Page {page}
      </span>
      <Button
        variant="outline"
        size="sm"
        className="min-h-11"
        disabled={!hasNext}
        onClick={() => go(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
