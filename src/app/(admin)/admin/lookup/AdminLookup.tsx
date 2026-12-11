"use client";

import { useQuery } from "@tanstack/react-query";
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
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(text.trim());
        }}
      >
        <Input
          className="w-full sm:max-w-lg sm:flex-1"
          aria-label="Find student or request"
          placeholder="Find student or request by name, number, email or reference"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setQuery("");
          }}
        />
        <Button
          type="submit"
          disabled={!text.trim()}
          className="w-full shrink-0 sm:w-auto"
        >
          Find
        </Button>
        <Link
          className="shrink-0 self-start text-sm whitespace-nowrap underline sm:self-center"
          href="/admin/accounts"
        >
          Accounts
        </Link>
      </form>
      {query && (
        <div aria-live="polite" className="rounded-md border p-3 text-sm">
          {results.isError ? (
            <button onClick={() => results.refetch()}>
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
                    className="block py-2 hover:underline"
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
