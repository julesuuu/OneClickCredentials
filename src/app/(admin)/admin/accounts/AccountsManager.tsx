"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  SearchX,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";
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
import type { AccountListQuery } from "./account-types";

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

const pageSizeOptions = [25, 50, 100] as const;

const columns = [
  { label: "Person", sort: "name" },
  { label: "Role" },
  { label: "Profile", hideMobile: true },
  { label: "Status" },
  { label: "Joined", sort: "joined" },
] as const;

type RoleFilter = NonNullable<AccountListQuery["role"]>;
type ProfileFilter = NonNullable<AccountListQuery["profile"]>;
type BannedFilter = NonNullable<AccountListQuery["banned"]>;

export default function AccountsManager({ viewer }: { viewer: AccountActor }) {
  const client = useQueryClient();
  const params = useSearchParams();
  const isSuperadminViewer = viewer.role === "superadmin";
  const roleOptions = isSuperadminViewer
    ? superadminRoleOptions
    : adminRoleOptions;
  const searchTerm = params.get("q") ?? "";
  const requestedType = params.get("type");
  // Role and profile are independent filters (new F2). Old `type` links
  // map onto both dimensions so shared/bookmarked URLs keep working.
  const requestedRole = params.get("role");
  const parsedRoleFilter: RoleFilter =
    requestedRole === "admin" ||
    requestedRole === "superadmin" ||
    requestedRole === "regular"
      ? requestedRole
      : requestedType === "admin"
        ? "admin"
        : requestedType === "superadmin"
          ? "superadmin"
          : requestedType === "student" || requestedType === "regular"
            ? "regular"
            : "all";
  // Admins have no staff role filters: a crafted staff filter deep link is
  // presented as "all" (their visible regular users) rather than an empty
  // staff-filtered list. The server still scopes results independently.
  const roleFilter: RoleFilter =
    !isSuperadminViewer &&
    (parsedRoleFilter === "admin" || parsedRoleFilter === "superadmin")
      ? "all"
      : parsedRoleFilter;
  const requestedProfile = params.get("profile");
  const profileFilter: ProfileFilter =
    requestedProfile === "has" || requestedProfile === "none"
      ? requestedProfile
      : requestedType === "student"
        ? "has"
        : requestedType === "regular"
          ? "none"
          : "all";
  const requestedBanned = params.get("banned");
  const bannedFilter: BannedFilter =
    requestedBanned === "banned" || requestedBanned === "active"
      ? requestedBanned
      : "all";
  // "No profile yet" accounts have no profile to be incomplete (F5).
  const incomplete =
    params.get("incomplete") === "1" && profileFilter !== "none";
  const requestedPage = Number.parseInt(params.get("page") ?? "1", 10);
  const page =
    Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedPageSize = Number.parseInt(params.get("pageSize") ?? "25", 10);
  const pageSize = pageSizeOptions.includes(
    requestedPageSize as (typeof pageSizeOptions)[number],
  )
    ? requestedPageSize
    : 25;
  const requestedSort = params.get("sort");
  const sort: NonNullable<AccountListQuery["sort"]> =
    requestedSort === "oldest" ||
    requestedSort === "nameAsc" ||
    requestedSort === "nameDesc"
      ? requestedSort
      : "newest";
  const accountId = params.get("account");
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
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
  const [jumpInput, setJumpInput] = useState("");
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

  const accountsQuery: AccountListQuery = {
    search: searchTerm || undefined,
    role: roleFilter,
    profile: profileFilter,
    banned: bannedFilter,
    profileIncomplete: incomplete,
    sort,
    page,
    pageSize,
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: accountQueryKeys.list(viewer, accountsQuery),
    queryFn: () => listAccounts(accountsQuery),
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
    bannedFilter !== "all" ||
    incomplete,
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
      incomplete: null,
      page: "1",
    });
  };

  return (
    <div className="space-y-5">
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
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="size-4" aria-hidden />
          Create account
        </Button>
      </div>
      <div className="flex flex-col gap-3 rounded-md border bg-card p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex flex-col gap-1">
          <Label htmlFor="account-search">Search</Label>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                ref={searchRef}
                id="account-search"
                aria-label="Search accounts"
                placeholder="Search by account name, student name, email, or student number"
                className="min-h-11 pl-9 sm:h-8"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && searchInput) clearSearch();
                }}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              aria-label="Clear search"
              disabled={!searchInput}
              tabIndex={searchInput ? 0 : -1}
              className={`min-h-11 shrink-0 sm:h-8 ${
                searchInput ? "" : "invisible"
              }`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearSearch}
            >
              Clear
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-1">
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
              className="min-h-11 w-full sm:h-8 sm:w-32"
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
        <div className="flex flex-col gap-1">
          <Label htmlFor="filter-profile">Student profile</Label>
          <Select
            value={profileFilter}
            onValueChange={(value) =>
              updateWorkspaceParams(
                value === "none"
                  ? {
                      profile: value,
                      type: null,
                      incomplete: null,
                      page: "1",
                    }
                  : { profile: value, type: null, page: "1" },
              )
            }
          >
            <SelectTrigger
              id="filter-profile"
              aria-label="Filter by student profile"
              className="min-h-11 w-full sm:h-8 sm:w-44"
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
        <div className="flex flex-col gap-1">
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
              className="min-h-11 w-full sm:h-8 sm:w-32"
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
        <div className="flex flex-col gap-1">
          <div className="flex min-h-11 items-center gap-2 sm:min-h-8">
            <Switch
              id="incomplete-profiles"
              checked={incomplete}
              disabled={profileFilter === "none"}
              aria-describedby={
                profileFilter === "none"
                  ? "incomplete-profiles-help"
                  : undefined
              }
              className="data-checked:bg-foreground"
              onCheckedChange={(checked) =>
                updateWorkspaceParams({
                  incomplete: checked ? "1" : null,
                  page: "1",
                })
              }
            />
            <Label htmlFor="incomplete-profiles">
              Student profiles incomplete only
            </Label>
          </div>
          {profileFilter === "none" && (
            <p
              id="incomplete-profiles-help"
              className="text-xs text-muted-foreground"
            >
              Unavailable with “No profile yet.”
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {isLoading
            ? "Loading accounts…"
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
        <Button
          variant="outline"
          className="min-h-11 sm:h-8"
          onClick={() => refetch()}
        >
          Could not load accounts · Retry
        </Button>
      ) : (
        <div className="rounded-md border" aria-busy={isLoading}>
          <Table>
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
                        "hideMobile" in column && column.hideMobile
                          ? "hidden md:table-cell"
                          : undefined
                      }
                    >
                      {"sort" in column && column.sort ? (
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-1 rounded-sm font-medium hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-8"
                          onClick={() =>
                            toggleSort(
                              column.sort === "name" ? "name" : "joined",
                            )
                          }
                        >
                          {column.label}
                          {ariaSort === "ascending" && (
                            <ChevronUp className="size-3.5" aria-hidden />
                          )}
                          {ariaSort === "descending" && (
                            <ChevronDown className="size-3.5" aria-hidden />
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
                  <TableRow key={index}>
                    <TableCell colSpan={columns.length}>
                      <Skeleton className="h-10 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : accounts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="py-8 text-center"
                  >
                    {hasActiveFilters ? (
                      <div className="space-y-3">
                        <div
                          className="mx-auto flex size-10 items-center justify-center rounded-full bg-muted"
                          aria-hidden
                        >
                          <SearchX className="size-5 text-muted-foreground" />
                        </div>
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
                          Clear search and filters
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div
                          className="mx-auto flex size-10 items-center justify-center rounded-full bg-muted"
                          aria-hidden
                        >
                          <UserPlus className="size-5 text-muted-foreground" />
                        </div>
                        <p className="font-medium">No accounts yet.</p>
                        <p className="text-sm text-muted-foreground">
                          Create the first account to get started.
                        </p>
                        <Button
                          variant="outline"
                          className="min-h-11 sm:h-8"
                          onClick={() => setCreateOpen(true)}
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
                  return (
                    <TableRow
                      key={account.id}
                      className="cursor-pointer transition-colors duration-150 hover:bg-muted/40"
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
                      <TableCell>
                        <button
                          type="button"
                          data-account-link
                          aria-label={`View account for ${displayName} (${account.email})`}
                          className="flex min-h-11 flex-col items-start justify-center rounded-sm text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-8"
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
                            className="block max-w-36 truncate font-medium underline sm:max-w-56"
                            title={displayName}
                          >
                            {displayName}
                          </span>
                          <span
                            className="block max-w-36 truncate text-xs text-muted-foreground sm:max-w-56"
                            title={secondaryLine}
                          >
                            {secondaryLine}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            normalizedRole === "superadmin"
                              ? "default"
                              : normalizedRole === "admin"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {deriveAccountRoleLabel(account.role)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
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
                      <TableCell>
                        {account.isBanned ? (
                          <>
                            <Badge variant="destructive">Banned</Badge>
                            {banDetail && (
                              <div className="mt-1 max-w-56 text-xs whitespace-normal text-muted-foreground">
                                {banDetail}
                              </div>
                            )}
                          </>
                        ) : (
                          <Badge variant="secondary">
                            <span
                              className="mr-1.5 inline-flex size-1.5 rounded-full bg-emerald-500"
                              aria-hidden
                            />
                            Active
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums md:text-sm">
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
            Page {currentPage} of {totalPages} · {total} accounts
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
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const parsed = Number.parseInt(jumpInput, 10);
                if (!Number.isFinite(parsed)) return;
                const target = Math.min(totalPages, Math.max(1, parsed));
                updateWorkspaceParams({ page: String(target) });
                setJumpInput("");
              }}
            >
              <Input
                aria-label="Jump to page"
                inputMode="numeric"
                placeholder="Page"
                className="min-h-11 w-20 sm:h-8"
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
              />
              <Button
                type="submit"
                variant="outline"
                className="min-h-11 sm:h-8"
              >
                Go
              </Button>
            </form>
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
        open={createOpen}
        onOpenChange={setCreateOpen}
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
