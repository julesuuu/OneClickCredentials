"use client";

import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { authClient } from "@/lib/auth-client";
import { accountQueryKeys } from "@/lib/account-query-keys";
import {
  normalizeRole,
  type AccountActor,
} from "@/lib/account-permissions";
import { searchAdminWorkspace } from "@/app/(admin)/admin/lookup/actions";

const inputLabel = "Find student or request by name, number, email or reference";

export function AdminSearch() {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const pathname = usePathname();
  const router = useRouter();

  // The header persists across admin navigation (layout), so reset any
  // in-flight search whenever the route changes.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setText("");
    setQuery("");
    setMobileOpen(false);
    setActiveIndex(-1);
  }

  const desktopRef = useRef<HTMLDivElement>(null);

  // Close the desktop results panel on outside pointer down (the query
  // only; typed text stays put for correction).
  useEffect(() => {
    if (!query) return;
    function onPointerDown(e: MouseEvent) {
      if (
        desktopRef.current &&
        !desktopRef.current.contains(e.target as Node)
      ) {
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [query]);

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

  const resultItems = results.data ?? [];
  const safeActiveIndex =
    activeIndex >= 0 && activeIndex < resultItems.length ? activeIndex : -1;

  function resultHref(r: (typeof resultItems)[number]) {
    return r.kind === "student"
      ? `/admin/accounts?account=${r.userId}`
      : `/admin/requests?request=${r.id}`;
  }

  function resetSearch() {
    setText("");
    setQuery("");
    setMobileOpen(false);
    setActiveIndex(-1);
  }

  function selectResult(index: number) {
    const item = resultItems[index];
    if (!item) return;
    router.push(resultHref(item));
    resetSearch();
  }

  function handleEscape() {
    if (query) {
      setQuery("");
      setActiveIndex(-1);
    } else if (mobileOpen) {
      setMobileOpen(false);
    }
  }

  function handleFieldKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      if (query) {
        e.preventDefault();
        e.stopPropagation();
      }
      handleEscape();
      return;
    }
    if (!query || resultItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex(
        ((safeActiveIndex >= 0 ? safeActiveIndex : -1) + 1) %
          resultItems.length,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        ((safeActiveIndex >= 0 ? safeActiveIndex : 0) -
          1 +
          resultItems.length) %
          resultItems.length,
      );
    }
  }

  function renderResults(idPrefix: string) {
    if (results.isError) {
      return (
        <button
          type="button"
          className="flex min-h-11 w-full items-center rounded-sm px-3 py-2.5 text-left text-sm underline focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => results.refetch()}
        >
          Search failed · Retry
        </button>
      );
    }
    if (results.isLoading) {
      return (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">
          Searching…
        </p>
      );
    }
    if (!resultItems.length) {
      return (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">
          No students or requests found.
        </p>
      );
    }
    return (
      <ul id={`${idPrefix}-listbox`} role="listbox" className="divide-y">
        {resultItems.map((r, i) => (
          <li
            key={`${r.kind}-${r.id}`}
            id={`${idPrefix}-option-${i}`}
            role="option"
            aria-selected={i === safeActiveIndex}
            onMouseEnter={() => setActiveIndex(i)}
          >
            <Link
              className={`${i === safeActiveIndex ? "bg-muted " : ""}block min-h-11 px-3 py-2.5 text-sm transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none sm:min-h-0 sm:py-2`}
              tabIndex={-1}
              href={resultHref(r)}
              onClick={resetSearch}
            >
              <span className="text-muted-foreground">
                {r.kind === "student" ? "Student" : "Request"} ·{" "}
              </span>
              <strong>{r.label}</strong>
              <span className="text-muted-foreground">
                {" "}
                · {r.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  function renderField(panelId: string, autoFocus = false) {
    return (
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-foreground/70"
          aria-hidden="true"
        />
        <Input
          autoFocus={autoFocus}
          className={`pl-9 ${text ? "pr-11" : ""} border-input bg-muted/80 placeholder:text-foreground/70 hover:bg-muted`}
          aria-label={inputLabel}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={!!query}
          aria-controls={
            resultItems.length > 0 ? `${panelId}-listbox` : undefined
          }
          aria-autocomplete="list"
          aria-activedescendant={
            safeActiveIndex >= 0
              ? `${panelId}-option-${safeActiveIndex}`
              : undefined
          }
          autoComplete="off"
          placeholder="Find student or request"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setQuery("");
            setActiveIndex(-1);
          }}
          onKeyDown={handleFieldKeyDown}
        />
        {text && (
          <button
            type="button"
            aria-label="Clear search"
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:w-9"
            onClick={() => {
              setText("");
              setQuery("");
              setActiveIndex(-1);
            }}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        ref={desktopRef}
        className="relative hidden min-w-0 flex-1 sm:block sm:max-w-md"
        onBlur={(e) => {
          if (
            !(e.relatedTarget instanceof Node) ||
            !e.currentTarget.contains(e.relatedTarget)
          ) {
            setQuery("");
            setActiveIndex(-1);
          }
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (safeActiveIndex >= 0) {
              selectResult(safeActiveIndex);
            } else {
              setQuery(text.trim());
            }
          }}
        >
          {renderField("desktop")}
        </form>
        {query && (
          <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(20rem,70vh)] overflow-y-auto rounded-lg border bg-popover text-popover-foreground shadow-lg">
            {renderResults("desktop")}
            <p role="status" className="sr-only">
              {results.isLoading
                ? "Searching…"
                : results.isError
                  ? "Search failed"
                  : `${resultItems.length} students or requests found`}
            </p>
          </div>
        )}
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Search students and requests"
            className="bg-muted/80 ring-1 ring-border hover:bg-muted sm:hidden"
          >
            <Search aria-hidden="true" />
          </Button>
        </SheetTrigger>
        <SheetContent side="top" showCloseButton={false} className="p-3">
          <SheetTitle className="sr-only">
            Search students and requests
          </SheetTitle>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (safeActiveIndex >= 0) {
                selectResult(safeActiveIndex);
              } else {
                setQuery(text.trim());
              }
            }}
            className="flex items-center gap-2"
          >
            {renderField("mobile", true)}
            <Button
              type="button"
              variant="ghost"
              className="shrink-0"
              onClick={() => setMobileOpen(false)}
            >
              Cancel
            </Button>
          </form>
          {query ? (
            <div className="mt-3 max-h-[60vh] overflow-y-auto rounded-lg border bg-card text-card-foreground">
              {renderResults("mobile")}
              <p role="status" className="sr-only">
                {results.isLoading
                  ? "Searching…"
                  : results.isError
                    ? "Search failed"
                    : `${resultItems.length} students or requests found`}
              </p>
            </div>
          ) : (
            <p className="mt-3 px-1 text-sm text-muted-foreground">
              Search by student name, number, email, or request reference.
            </p>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
