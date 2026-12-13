"use client";

import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { accountQueryKeys } from "@/lib/account-query-keys";
import {
  normalizeRole,
  type AccountActor,
} from "@/lib/account-permissions";
import { searchAdminWorkspace } from "./actions";

export function AdminLookup() {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  // Cache scope only (presentation): the lookup action re-authorizes with
  // requireAdmin on the server. Scoping by actor prevents one admin's
  // cached results being served after an identity switch in this client.
  const { data: sessionData } = authClient.useSession();
  const sessionRole = sessionData?.user
    ? normalizeRole(sessionData.user.role)
    : null;
  const viewer: AccountActor | null =
    sessionData?.user && sessionRole
      ? { id: sessionData.user.id, role: sessionRole }
      : null;
  const results = useQuery({
    queryKey: viewer
      ? accountQueryKeys.lookup(viewer, query)
      : ["admin-lookup", "pending-viewer", query],
    queryFn: () => searchAdminWorkspace(query),
    enabled: !!query && viewer !== null,
  });
  return (
    <section className="space-y-3">
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(text.trim());
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            className={text ? "border-input/60 pr-9 pl-9" : "border-input/60 pl-9"}
            aria-label="Find student or request"
            placeholder="Find student or request by name, number, email or reference"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setQuery("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && text) {
                setText("");
                setQuery("");
              }
            }}
          />
          {text && (
            <button
              type="button"
              aria-label="Clear search"
              className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              onClick={() => {
                setText("");
                setQuery("");
              }}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <Button type="submit" disabled={!text.trim()} className="shrink-0">
          Find
        </Button>
      </form>
      {query && (
        <div aria-live="polite" className="rounded-md border p-3 text-sm">
          {results.isError ? (
            <button
              className="rounded-sm underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() => results.refetch()}
            >
              Search failed · Retry
            </button>
          ) : results.isLoading ? (
            "Searching…"
          ) : !results.data?.length ? (
            "No students or requests found."
          ) : (
            <ul className="divide-y">
              {results.data.map((r) => (
                <li key={`${r.kind}-${r.id}`}>
                  <Link
                    className="block rounded-sm py-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    href={
                      r.kind === "student"
                        ? `/admin/accounts?account=${r.userId}`
                        : `/admin/requests?request=${r.id}`
                    }
                  >
                    {r.kind === "student" ? "Student" : "Request"} ·{" "}
                    <strong>{r.label}</strong> · {r.description}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
