import type { AccountActor } from "@/lib/account-permissions";

/**
 * Shared React Query keys for account surfaces.
 *
 * Every key is scoped by the acting viewer's id and role so results fetched
 * for one account manager can never be served to another after an identity
 * or impersonation transition in the same client. The viewer is a
 * presentation/cache scope only: server actions re-authorize independently.
 */
export const accountQueryKeys = {
  listRoot: (viewer: AccountActor) =>
    ["admin-accounts", viewer.id, viewer.role] as const,
  list: (viewer: AccountActor, query: unknown) =>
    [...accountQueryKeys.listRoot(viewer), query] as const,

  detailRoot: (viewer: AccountActor) =>
    ["admin-account", viewer.id, viewer.role] as const,
  detail: (viewer: AccountActor, accountId: string) =>
    [...accountQueryKeys.detailRoot(viewer), accountId] as const,

  lookupRoot: (viewer: AccountActor) =>
    ["admin-lookup", viewer.id, viewer.role] as const,
  lookup: (viewer: AccountActor, query: string) =>
    [...accountQueryKeys.lookupRoot(viewer), query] as const,

  /** All cache roots owned by one viewer, for invalidation/removal. */
  forViewer: (viewer: AccountActor) =>
    [
      accountQueryKeys.listRoot(viewer),
      accountQueryKeys.detailRoot(viewer),
      accountQueryKeys.lookupRoot(viewer),
    ] as const,
};
