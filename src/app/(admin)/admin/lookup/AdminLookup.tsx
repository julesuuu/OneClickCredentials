"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { accountQueryKeys } from "@/lib/account-query-keys";
import type { AccountActor } from "@/lib/account-permissions";
import { searchAdminWorkspace } from "./actions";
import { lookupTabsByKind, type LookupSelection } from "./types";

const inputLabel =
  "Find student, request, or appointment by name, number, email, or reference";

const kindLabels = {
  student: "Student",
  request: "Request",
  appointment: "Appointment",
} as const;

// Loaded on first selection only: the dialog's tabs/details/actions should
// not ship in the dashboard bundle for visitors who never open a record.
const loadLookupRecordDialog = () =>
  import("./LookupRecordDialog").then((mod) => ({
    default: mod.LookupRecordDialog,
  }));

function createLookupRecordDialog() {
  return lazy(loadLookupRecordDialog);
}

const InitialLookupRecordDialog = createLookupRecordDialog();

/** Contains dialog chunk-load/render failures to this card (with retry)
 * instead of escalating to the whole-dashboard error boundary. */
class LookupDialogBoundary extends Component<
  { children: ReactNode; onRetry: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mt-3 space-y-2 rounded-md border p-3">
        <p className="text-sm">Couldn’t load the record details.</p>
        <Button type="button" size="sm" onClick={this.props.onRetry}>
          Try again
        </Button>
      </div>
    );
  }
}

export function AdminLookup({ viewer }: { viewer: AccountActor }) {
  const [text, setText] = useState("");
  const [selection, setSelection] = useState<LookupSelection | null>(null);
  const [dialogAttempt, setDialogAttempt] = useState(0);
  // Replaced on retry (from the boundary's handler, not render) because a
  // lazy component caches its load failure permanently.
  const [LookupRecordDialog, setLookupRecordDialog] = useState(
    () => InitialLookupRecordDialog,
  );
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const openedFrom = useRef<HTMLButtonElement>(null);
  const query = text.trim().slice(0, 160);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const results = useQuery({
    queryKey: accountQueryKeys.lookup(viewer, debouncedQuery),
    queryFn: () => searchAdminWorkspace(debouncedQuery),
    enabled: !!query && debouncedQuery === query,
  });

  const searching = debouncedQuery !== query || results.isPending;

  function changeText(value: string) {
    setText(value);
    setSelection(null);
  }

  return (
    <section
      aria-label="Find a record"
      className="rounded-lg border bg-card p-4 text-card-foreground"
    >
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-foreground/70"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          className={`min-h-11 pl-9 ${text ? "pr-11" : ""} border-input bg-muted/80 placeholder:text-foreground/70 hover:bg-muted`}
          aria-label={inputLabel}
          placeholder="Find student, request, or appointment"
          autoComplete="off"
          value={text}
          onChange={(e) => changeText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && text) {
              e.preventDefault();
              changeText("");
            }
          }}
        />
        {text && (
          <button
            type="button"
            aria-label="Clear search"
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => {
              changeText("");
              inputRef.current?.focus();
            }}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <p role="status" className="sr-only">
        {query && !searching && results.isSuccess && results.data.length > 0
          ? `${results.data.length} ${results.data.length === 1 ? "result" : "results"} found.`
          : ""}
      </p>

      {!query ? (
        <p className="mt-3 px-1 text-sm text-muted-foreground">
          Search by student name, number, or email, request reference, or
          appointment.
        </p>
      ) : searching ? (
        <p role="status" className="mt-3 px-1 text-sm text-muted-foreground">Searching…</p>
      ) : results.isError ? (
        <button
          type="button"
          className="mt-3 flex min-h-11 w-full items-center rounded-sm px-1 text-left text-sm underline focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => results.refetch()}
        >
          Search failed · Retry
        </button>
      ) : !results.data?.length ? (
        <p role="status" className="mt-3 px-1 text-sm text-muted-foreground">
          No students, requests, or appointments found.
        </p>
      ) : (
        <ul className="mt-3 max-h-80 divide-y overflow-y-auto border-t">
          {results.data.map((result) => (
            <li key={`${result.kind}-${result.id}`}>
              <button
                type="button"
                aria-haspopup="dialog"
                onFocus={() => {
                  void loadLookupRecordDialog().catch(() => undefined);
                }}
                onMouseEnter={() => {
                  void loadLookupRecordDialog().catch(() => undefined);
                }}
                onClick={(event) => {
                  openedFrom.current = event.currentTarget;
                  setSelection({ ...result, initialTab: lookupTabsByKind[result.kind] });
                }}
                className="flex min-h-11 w-full flex-wrap items-center gap-1.5 px-2 py-2 text-left text-sm transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="text-muted-foreground">
                  {kindLabels[result.kind]} ·
                </span>
                <strong>{result.label}</strong>
                <span className="text-muted-foreground">
                  · {result.description}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selection && (
        <LookupDialogBoundary
          key={dialogAttempt}
          onRetry={() => {
            setLookupRecordDialog(createLookupRecordDialog());
            setDialogAttempt((attempt) => attempt + 1);
          }}
        >
          <Suspense
            fallback={
              <div
                role="status"
                aria-busy="true"
                className="fixed inset-0 z-50 flex items-center justify-center bg-background/80"
              >
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                  Loading record…
                </span>
              </div>
            }
          >
            <LookupRecordDialog
              selection={selection}
              viewer={viewer}
              onClose={() => setSelection(null)}
              restoreFocus={() => {
                const result = openedFrom.current;
                (result?.isConnected ? result : inputRef.current)?.focus();
              }}
            />
          </Suspense>
        </LookupDialogBoundary>
      )}
    </section>
  );
}
