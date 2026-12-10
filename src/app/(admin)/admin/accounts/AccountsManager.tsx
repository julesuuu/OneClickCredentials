"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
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
import { updateWorkspaceParams } from "../workspace-links";
import { AccountDetailDialog } from "./AccountDetailDialog";
import { CreateAccountDialog } from "./CreateAccountDialog";
import { listAccounts } from "./actions";
import { deriveAccountRoleLabel } from "./account-types";
import type { AccountListQuery } from "./account-types";

const roleOptions = [
  { value: "all", label: "All roles" },
  { value: "admin", label: "Admins" },
  { value: "regular", label: "Regular users" },
] as const;

const profileOptions = [
  { value: "all", label: "All accounts" },
  { value: "has", label: "Has student profile" },
  { value: "none", label: "No profile yet" },
] as const;

const statusOptions = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "banned", label: "Banned" },
] as const;

const columns = [
  "Person",
  "Role / profile",
  "Student",
  "Profile",
  "Status",
  "Joined",
];

type RoleFilter = NonNullable<AccountListQuery["role"]>;
type ProfileFilter = NonNullable<AccountListQuery["profile"]>;
type BannedFilter = NonNullable<AccountListQuery["banned"]>;

export default function AccountsManager() {
  const params = useSearchParams();
  const searchTerm = params.get("q") ?? "";
  const requestedType = params.get("type");
  // Role and profile are independent filters (new F2). Old `type` links
  // map onto both dimensions so shared/bookmarked URLs keep working.
  const requestedRole = params.get("role");
  const roleFilter: RoleFilter =
    requestedRole === "admin" || requestedRole === "regular"
      ? requestedRole
      : requestedType === "admin"
        ? "admin"
        : requestedType === "student" || requestedType === "regular"
          ? "regular"
          : "all";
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
  const accountId = params.get("account");
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const rowIndex = useRef(0);
  const previousAccountId = useRef<string | null>(null);

  useEffect(() => {
    if (previousAccountId.current && !accountId) {
      requestAnimationFrame(() => {
        const links = document.querySelectorAll<HTMLButtonElement>(
          "[data-account-link]",
        );
        const target = opener.current?.isConnected
          ? opener.current
          : links[Math.min(rowIndex.current, links.length - 1)];
        (target ?? heading.current)?.focus({ preventScroll: true });
      });
    }
    previousAccountId.current = accountId;
  }, [accountId]);

  const closeAccount = () => {
    if (window.history.state?.fromQueue) window.history.back();
    else updateWorkspaceParams({ account: null });
  };

  const [searchInput, setSearchInput] = useState(searchTerm);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (searchInput === searchTerm) return;
    const timeout = setTimeout(() => {
      updateWorkspaceParams({ q: searchInput || null, page: "1" });
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchInput, searchTerm]);

  const accountsQuery: AccountListQuery = {
    search: searchTerm || undefined,
    role: roleFilter,
    profile: profileFilter,
    banned: bannedFilter,
    profileIncomplete: incomplete,
    page,
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-accounts", accountsQuery],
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
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-3xl font-bold tracking-tight"
        >
          Accounts
        </h1>
        <Button
          variant="default"
          className="min-h-11 sm:min-h-9"
          onClick={() => setCreateOpen(true)}
        >
          Create account
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Input
          aria-label="Search accounts"
          placeholder="Search by account name, student name, email, or student number"
          className="min-h-11 sm:h-9 sm:min-h-9 sm:max-w-md"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <Select
          value={roleFilter}
          onValueChange={(value) =>
            updateWorkspaceParams({ role: value, type: null, page: "1" })
          }
        >
          <SelectTrigger
            aria-label="Filter by role"
            className="min-h-11 w-full sm:min-h-9 sm:w-auto"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roleOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
            aria-label="Filter by student profile"
            className="min-h-11 w-full sm:min-h-9 sm:w-auto"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {profileOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={bannedFilter}
          onValueChange={(value) =>
            updateWorkspaceParams({ banned: value, page: "1" })
          }
        >
          <SelectTrigger
            aria-label="Filter by account status"
            className="min-h-11 w-full sm:min-h-9 sm:w-auto"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex min-h-11 items-center gap-2 sm:min-h-9">
          <Switch
            id="incomplete-profiles"
            checked={incomplete}
            disabled={profileFilter === "none"}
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
      </div>
      {isError ? (
        <Button
          variant="outline"
          className="min-h-11 sm:min-h-9"
          onClick={() => refetch()}
        >
          Could not load accounts · Retry
        </Button>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((heading) => (
                  <TableHead key={heading}>{heading}</TableHead>
                ))}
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
                        <p>No accounts match your search and filters.</p>
                        <Button
                          variant="outline"
                          className="min-h-11 sm:min-h-9"
                          onClick={clearFilters}
                        >
                          Clear search and filters
                        </Button>
                      </div>
                    ) : (
                      "No accounts yet."
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                accounts.map((account, index) => {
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
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={(event) => {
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
                          className="flex min-h-11 flex-col items-start justify-center text-left sm:min-h-9"
                          onClick={(event) => {
                            opener.current = event.currentTarget;
                            rowIndex.current = index;
                            updateWorkspaceParams(
                              { account: account.id },
                              !accountId,
                            );
                          }}
                        >
                          <span className="block max-w-56 truncate font-medium underline">
                            {account.studentProfile?.fullName ?? account.name}
                          </span>
                          <span className="block max-w-56 truncate text-xs text-muted-foreground">
                            {account.studentProfile &&
                            account.studentProfile.fullName !== account.name
                              ? `${account.name} · ${account.email}`
                              : account.email}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant={
                              account.role === "admin" ? "secondary" : "outline"
                            }
                          >
                            {deriveAccountRoleLabel(account.role)}
                          </Badge>
                          {account.studentProfile && (
                            <Badge variant="secondary">Student profile</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {account.studentProfile ? (
                          <>
                            <span className="font-mono tabular-nums">
                              {account.studentProfile.studentNumber}
                            </span>
                            {` · ${account.studentProfile.course} · ${formatEnumValue(account.studentProfile.yearLevel)}`}
                          </>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        {account.studentProfile ? (
                          <Badge
                            variant={
                              account.studentProfile.isProfileComplete
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {account.studentProfile.isProfileComplete
                              ? "Complete"
                              : "Incomplete"}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        {account.isBanned ? (
                          <>
                            <Badge variant="destructive">Banned</Badge>
                            {banDetail && (
                              <div
                                className="mt-1 max-w-56 truncate text-xs text-muted-foreground"
                                title={banDetail}
                              >
                                {banDetail}
                              </div>
                            )}
                          </>
                        ) : (
                          <Badge variant="secondary">Active</Badge>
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
          <p className="text-sm text-muted-foreground">
            Page {currentPage} of {totalPages} · {total} accounts
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="min-h-11 sm:min-h-9"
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
              className="min-h-11 sm:min-h-9"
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
      <CreateAccountDialog open={createOpen} onOpenChange={setCreateOpen} />
      {accountId && (
        <AccountDetailDialog
          key={accountId}
          id={accountId}
          onClose={closeAccount}
        />
      )}
    </div>
  );
}
