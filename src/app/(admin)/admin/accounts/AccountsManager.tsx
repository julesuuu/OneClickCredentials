"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronDown, ChevronUp, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DialogLayout } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatEnumValue } from "@/lib/utils";
import { accountQueryKeys } from "@/lib/account-query-keys";
import { normalizeRole, type AccountActor } from "@/lib/account-permissions";
import { updateWorkspaceParams } from "../workspace-links";
import { AccountDetailDialog } from "./AccountDetailDialog";
import { CreateAccountDialog } from "./CreateAccountDialog";
import { listAccounts } from "./actions";
import { deriveAccountRoleLabel } from "./account-types";
import { pageSizeOptions, readAccountListQuery } from "./account-list-query";

const adminRoleOptions = [
  { value: "all", label: "All roles" },
  { value: "regular", label: "Regular users" },
] as const;

const superadminRoleOptions = [
  { value: "all", label: "All roles" },
  { value: "admin", label: "Admins" },
  { value: "superadmin", label: "Superadmins" },
  { value: "regular", label: "Regular users" },
] as const;

const profileOptions = [
  { value: "all", label: "All profile states" },
  { value: "has", label: "Has student profile" },
  { value: "none", label: "No profile yet" },
] as const;

const statusOptions = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "banned", label: "Banned" },
] as const;

const columns = [
  { label: "Person", sort: "name" },
  { label: "Role", className: "hidden @2xl:table-cell" },
  { label: "Profile", className: "hidden @2xl:table-cell" },
  { label: "Status", className: "hidden @2xl:table-cell" },
  { label: "Joined", sort: "joined", className: "w-[43%] px-1 @2xl:w-auto @2xl:px-2" },
] as const;

export default function AccountsManager({
  viewer,
  createDialogLayout,
}: {
  viewer: AccountActor;
  createDialogLayout?: DialogLayout;
}) {
  const client = useQueryClient();
  const params = useSearchParams();
  const isSuperadminViewer = viewer.role === "superadmin";
  const roleOptions = isSuperadminViewer
    ? superadminRoleOptions
    : adminRoleOptions;
  const accountsQuery = readAccountListQuery(params, isSuperadminViewer);
  const {
    search: searchTerm = "",
    role: roleFilter,
    profile: profileFilter,
    banned: bannedFilter,
    sort,
    page,
    pageSize,
  } = accountsQuery;
  const accountId = params.get("account");
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const createOpener = useRef<HTMLButtonElement | null>(null);
  const rowIndex = useRef(0);
  const previousAccountId = useRef<string | null>(null);
  const previousViewer = useRef<AccountActor | null>(null);

  // Viewer-scoped keys already stop another manager's data being served,
  // but drop the previous viewer's cached account entries outright when
  // the signed-in identity changes under this mounted manager.
  useEffect(() => {
    const previous = previousViewer.current;
    if (
      previous &&
      (previous.id !== viewer.id || previous.role !== viewer.role)
    ) {
      for (const queryKey of accountQueryKeys.forViewer(previous)) {
        client.removeQueries({ queryKey: [...queryKey] });
      }
    }
    previousViewer.current = viewer;
  }, [client, viewer]);

  useEffect(() => {
    if (previousAccountId.current && !accountId) {
      requestAnimationFrame(() => {
        const target = opener.current?.isConnected
          ? opener.current
          : heading.current;
        target?.focus({ preventScroll: true });
      });
    }
    previousAccountId.current = accountId;
  }, [accountId]);

  const closingRef = useRef(false);
  const closeAccount = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    window.setTimeout(() => {
      closingRef.current = false;
    }, 600);
    if (window.history.state?.fromQueue) window.history.back();
    else updateWorkspaceParams({ account: null });
  };

  const [searchInput, setSearchInput] = useState(searchTerm);
  const [createOpen, setCreateOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Sync the draft when `q` changes externally (Back/Forward, pasted link)
  // during render, without clobbering the caret while typing a debounced value.
  const [prevSearchTerm, setPrevSearchTerm] = useState(searchTerm);
  if (searchTerm !== prevSearchTerm) {
    setPrevSearchTerm(searchTerm);
    setSearchInput(searchTerm);
  }

  useEffect(() => {
    if (searchInput === searchTerm) return;
    const timeout = setTimeout(() => {
      updateWorkspaceParams({ q: searchInput || null, page: "1" });
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchInput, searchTerm]);

  const clearSearch = () => {
    setSearchInput("");
    updateWorkspaceParams({ q: null, page: "1" });
    searchRef.current?.focus();
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: accountQueryKeys.list(viewer, accountsQuery),
    queryFn: () => listAccounts(accountsQuery),
    // The Superadmin route already fetched this list for the current URL.
    staleTime: isSuperadminViewer ? 30_000 : 0,
  });

  const accounts = data?.accounts ?? [];
  const currentPage = data?.page ?? page;
  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1;
  const total = data?.total ?? 0;
  const hasActiveFilters = Boolean(
    searchTerm ||
    roleFilter !== "all" ||
    profileFilter !== "all" ||
    bannedFilter !== "all",
  );
  const toggleSort = (field: "name" | "joined") => {
    const next =
      field === "name"
        ? sort === "nameAsc"
          ? "nameDesc"
          : "nameAsc"
        : sort === "oldest"
          ? "newest"
          : "oldest";
    updateWorkspaceParams({
      sort: next === "newest" ? null : next,
      page: "1",
    });
  };
  const clearFilters = () => {
    setSearchInput("");
    updateWorkspaceParams({
      q: null,
      type: null,
      role: null,
      profile: null,
      banned: null,
      page: "1",
    });
    searchRef.current?.focus();
  };
  const openCreate = (event: React.MouseEvent<HTMLButtonElement>) => {
    createOpener.current = event.currentTarget;
    setCreateOpen(true);
  };

  return (
    <div data-accounts-workspace="" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-2xl font-bold tracking-tight"
          >
            Accounts
          </h1>
          <p className="text-sm text-muted-foreground">
            {viewer.role === "superadmin"
              ? "Find anyone and manage their login, profile, role, and access."
              : "Find a student or regular user and help with their login, profile, and access."}
          </p>
        </div>
        <Button
          variant="default"
          className="min-h-11 sm:h-8"
          onClick={openCreate}
        >
          <Plus className="size-4" aria-hidden />
          Create account
        </Button>
      </div>
      <div data-account-filters="" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor="account-search">Search</Label>
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              ref={searchRef}
              id="account-search"
              aria-label="Search accounts"
              placeholder="Name, email, or student number"
              className={`min-h-11 pl-9 sm:h-8 ${searchInput ? "pr-10" : ""}`}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && searchInput) clearSearch();
              }}
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onMouseDown={(event) => event.preventDefault()}
                onClick={clearSearch}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor="filter-role">Role</Label>
          <Select
            value={roleFilter}
            onValueChange={(value) =>
              updateWorkspaceParams({ role: value, type: null, page: "1" })
            }
          >
            <SelectTrigger
              id="filter-role"
              aria-label="Filter by role"
              className="min-h-11 w-full sm:h-8"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {roleOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor="filter-profile">Student profile</Label>
          <Select
            value={profileFilter}
            onValueChange={(value) =>
              updateWorkspaceParams(
                value === "none"
                  ? {
                      profile: value,
                      type: null,
                      page: "1",
                    }
                  : { profile: value, type: null, page: "1" },
              )
            }
          >
            <SelectTrigger
              id="filter-profile"
              aria-label="Filter by student profile"
              className="min-h-11 w-full sm:h-8"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {profileOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor="filter-status">Account status</Label>
          <Select
            value={bannedFilter}
            onValueChange={(value) =>
              updateWorkspaceParams({ banned: value, page: "1" })
            }
          >
            <SelectTrigger
              id="filter-status"
              aria-label="Filter by account status"
              className="min-h-11 w-full sm:h-8"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {statusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {isLoading
            ? "Loading accounts…"
            : isError
              ? "Could not load accounts"
              : `${total} ${total === 1 ? "account" : "accounts"}`}
        </p>
        {hasActiveFilters && (
          <Button
            variant="outline"
            className="min-h-11 sm:h-8"
            onClick={clearFilters}
          >
            Clear all filters
          </Button>
        )}
      </div>
      {isError ? (
        <div className="space-y-3 rounded-md border bg-card p-6 text-center">
          <p className="font-medium">Could not load accounts.</p>
          <p className="text-sm text-muted-foreground">
            Check your connection, then try again.
          </p>
          <Button
            variant="outline"
            className="min-h-11 sm:h-8"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      ) : (
        <div className="@container overflow-hidden rounded-md border bg-card" aria-busy={isLoading}>
          <Table className="table-fixed @2xl:table-auto">
            <TableHeader>
              <TableRow>
                {columns.map((column) => {
                  const ariaSort =
                    "sort" in column && column.sort === "name"
                      ? sort === "nameAsc"
                        ? "ascending"
                        : sort === "nameDesc"
                          ? "descending"
                          : "none"
                      : "sort" in column && column.sort === "joined"
                        ? sort === "oldest"
                          ? "ascending"
                          : sort === "newest"
                            ? "descending"
                            : "none"
                        : undefined;
                  return (
                    <TableHead
                      key={column.label}
                      aria-sort={ariaSort}
                      className={
                        "className" in column
                          ? column.className
                          : undefined
                      }
                    >
                      {"sort" in column && column.sort ? (
                        <button
                          type="button"
                          className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-1 rounded-sm font-medium whitespace-normal hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8 sm:flex-nowrap"
                          onClick={() =>
                            toggleSort(
                              column.sort === "name" ? "name" : "joined",
                            )
                          }
                        >
                          <span className="min-w-0 wrap-anywhere">{column.label}</span>
                          {ariaSort === "ascending" && (
                            <ChevronUp className="size-3.5 shrink-0" aria-hidden />
                          )}
                          {ariaSort === "descending" && (
                            <ChevronDown className="size-3.5 shrink-0" aria-hidden />
                          )}
                        </button>
                      ) : (
                        column.label
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index} aria-hidden="true">
                    {columns.map((column, columnIndex) => (
                      <TableCell
                        key={column.label}
                        className={
                          "className" in column
                            ? column.className
                            : undefined
                        }
                      >
                        <Skeleton
                          className={
                            columnIndex === 0
                              ? "h-4 w-40 max-w-full"
                              : "h-4 w-20 max-w-full"
                          }
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : accounts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="py-8 text-center whitespace-normal"
                      >
                    {hasActiveFilters ? (
                      <div className="space-y-3">
                        <p className="font-medium">
                          No accounts match your search and filters.
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Try a different search term, or clear the filters.
                        </p>
                        <Button
                          variant="outline"
                          className="min-h-11 sm:h-8"
                          onClick={clearFilters}
                        >
                          Clear all filters
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <p className="font-medium">No accounts yet.</p>
                        <p className="text-sm text-muted-foreground">
                          Create the first account to get started.
                        </p>
                        <Button
                          variant="outline"
                          className="min-h-11 sm:h-8"
                          onClick={openCreate}
                        >
                          Create the first account
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                accounts.map((account, index) => {
                  const displayName =
                    account.studentProfile?.fullName ?? account.name;
                  const normalizedRole = normalizeRole(account.role);
                  const secondaryLine =
                    account.studentProfile &&
                    account.studentProfile.fullName !== account.name
                      ? `${account.name} · ${account.email}`
                      : account.email;
                  const profileFacts = account.studentProfile
                    ? [
                        account.studentProfile.studentNumber.trim() ||
                          "No student number",
                        account.studentProfile.course.trim(),
                        formatEnumValue(account.studentProfile.yearLevel),
                      ].filter(Boolean)
                    : [];
                  const banDetail = [
                    account.banReason,
                    account.banExpires
                      ? `until ${format(
                          new Date(account.banExpires),
                          "MMM d, yyyy",
                        )}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  const roleBadge = (
                    <Badge
                      variant={normalizedRole === "superadmin" ? "secondary" : "outline"}
                      className="max-w-full whitespace-normal"
                    >
                      {deriveAccountRoleLabel(account.role)}
                    </Badge>
                  );
                  const statusBadge = account.isBanned ? (
                    <Badge variant="destructive">Banned</Badge>
                  ) : (
                    <Badge variant="secondary">
                      <span
                        className="mr-1.5 inline-flex size-1.5 rounded-full bg-emerald-500"
                        aria-hidden
                      />
                      Active
                    </Badge>
                  );
                  return (
                    <TableRow
                      key={account.id}
                      className="cursor-pointer duration-150"
                      onClick={(event) => {
                        const selection = window.getSelection();
                        if (
                          selection &&
                          !selection.isCollapsed &&
                          selection.toString().trim().length > 0
                        )
                          return;
                        if ((event.target as HTMLElement).closest("button"))
                          return;
                        event.currentTarget
                          .querySelector<HTMLButtonElement>(
                            "button[data-account-link]",
                          )
                          ?.click();
                      }}
                    >
                      <TableCell className="whitespace-normal @2xl:whitespace-nowrap">
                        <button
                          type="button"
                          data-account-link
                          aria-label={`View account for ${displayName} (${account.email})`}
                          className="flex min-h-11 max-w-full flex-col items-start justify-center rounded-sm text-left focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8"
                          onClick={(event) => {
                            opener.current = event.currentTarget;
                            rowIndex.current = index;
                            updateWorkspaceParams(
                              { account: account.id },
                              !accountId,
                            );
                          }}
                        >
                          <span
                            className="block max-w-full truncate font-medium @2xl:max-w-56"
                            title={displayName}
                          >
                            {displayName}
                          </span>
                          <span
                            className="block max-w-full truncate text-xs text-muted-foreground @2xl:max-w-56"
                            title={secondaryLine}
                          >
                            {secondaryLine}
                          </span>
                        </button>
                        <div className="mt-1 flex flex-wrap gap-1 @2xl:hidden">
                          {roleBadge}
                          {statusBadge}
                        </div>
                      </TableCell>
                      <TableCell className="hidden @2xl:table-cell">
                        {roleBadge}
                      </TableCell>
                      <TableCell data-account-profile="" className="hidden whitespace-normal wrap-anywhere @2xl:table-cell">
                        {account.studentProfile ? (
                          <>
                            <span
                              className="font-mono tabular-nums"
                              title={profileFacts.join(" · ")}
                            >
                              {profileFacts[0]}
                            </span>
                            {profileFacts.length > 1 && (
                              <span>{` · ${profileFacts.slice(1).join(" · ")}`}</span>
                            )}
                            <span
                              className={`block text-xs ${
                                account.studentProfile.isProfileComplete
                                  ? "text-muted-foreground"
                                  : "font-medium text-destructive"
                              }`}
                            >
                              {account.studentProfile.isProfileComplete
                                ? "Complete profile"
                                : "Incomplete profile"}
                            </span>
                          </>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="hidden @2xl:table-cell">
                        {statusBadge}
                        {account.isBanned && banDetail && (
                          <div className="mt-1 max-w-56 text-xs whitespace-normal text-muted-foreground">
                            {banDetail}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="px-1 font-mono text-xs break-words whitespace-normal tabular-nums sm:px-2 sm:whitespace-nowrap md:text-sm">
                        {format(new Date(account.createdAt), "MMM d, yyyy")}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}
      {!isError && !isLoading && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-sm text-muted-foreground tabular-nums">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="accounts-page-size">Per page</Label>
            <Select
              value={String(pageSize)}
              onValueChange={(value) =>
                updateWorkspaceParams({ pageSize: value, page: "1" })
              }
            >
              <SelectTrigger
                id="accounts-page-size"
                aria-label="Accounts per page"
                className="min-h-11 w-24 sm:h-8"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                position="popper"
                align="start"
                className="min-w-24"
              >
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              className="min-h-11 sm:h-8"
              disabled={currentPage <= 1}
              onClick={() =>
                updateWorkspaceParams({
                  page: String(currentPage - 1),
                })
              }
            >
              Previous
            </Button>
            <Button
              variant="outline"
              className="min-h-11 sm:h-8"
              disabled={currentPage >= totalPages}
              onClick={() =>
                updateWorkspaceParams({
                  page: String(currentPage + 1),
                })
              }
            >
              Next
            </Button>
          </div>
        </div>
      )}
      <CreateAccountDialog
        layout={createDialogLayout}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const target = createOpener.current?.isConnected
            ? createOpener.current
            : heading.current;
          target?.focus();
        }}
        viewer={viewer}
      />
      {accountId && (
        <AccountDetailDialog
          key={accountId}
          id={accountId}
          onClose={closeAccount}
          viewer={viewer}
        />
      )}
    </div>
  );
}
