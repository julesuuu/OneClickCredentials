import type { AccountListQuery } from "./account-types";

export const pageSizeOptions = [25, 50, 100] as const;

export function readAccountListQuery(
  params: Pick<URLSearchParams, "get">,
  isSuperadmin: boolean,
): Required<Omit<AccountListQuery, "search" | "type">> &
  Pick<AccountListQuery, "search"> {
  const type = isSuperadmin ? params.get("type") : null;
  const requestedRole = isSuperadmin ? params.get("role") : null;
  const legacyRole =
    type === "admin" || type === "superadmin"
      ? type
      : type === "student" || type === "regular"
        ? "regular"
        : "all";
  const role =
    requestedRole === "admin" ||
    requestedRole === "superadmin" ||
    requestedRole === "regular"
      ? requestedRole
      : legacyRole;
  const profile = isSuperadmin ? params.get("profile") : null;
  const banned = isSuperadmin ? params.get("banned") : null;
  const sort = params.get("sort");
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  const pageSize = Number.parseInt(params.get("pageSize") ?? "25", 10);

  return {
    search: params.get("q") || undefined,
    role,
    profile:
      profile === "has" || profile === "none"
        ? profile
        : type === "student"
          ? "has"
          : type === "regular"
            ? "none"
            : "all",
    banned: banned === "banned" || banned === "active" ? banned : "all",
    sort: sort === "oldest" || sort === "nameAsc" || sort === "nameDesc" ? sort : "newest",
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: pageSizeOptions.find((option) => option === pageSize) ?? 25,
  };
}
