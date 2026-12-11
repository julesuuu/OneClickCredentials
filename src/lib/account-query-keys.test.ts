import { describe, expect, it } from "vitest";
import { accountQueryKeys } from "./account-query-keys";
import type { AccountActor } from "./account-permissions";

const admin1: AccountActor = { id: "admin_1", role: "admin" };
const admin2: AccountActor = { id: "admin_2", role: "admin" };
const superadmin1: AccountActor = { id: "super_1", role: "superadmin" };

describe("accountQueryKeys", () => {
  it("scopes list keys by actor id and role", () => {
    const query = { role: "all" as const, page: 1 };
    expect(accountQueryKeys.list(admin1, query)).toEqual(
      accountQueryKeys.list({ ...admin1 }, { ...query }),
    );
    expect(accountQueryKeys.list(admin1, query)).not.toEqual(
      accountQueryKeys.list(admin2, query),
    );
    expect(
      accountQueryKeys.list({ id: "admin_1", role: "superadmin" }, query),
    ).not.toEqual(accountQueryKeys.list(admin1, query));
    expect(accountQueryKeys.list(admin1, query)).not.toEqual(
      accountQueryKeys.list(admin1, { role: "all", page: 2 }),
    );
  });

  it("scopes detail keys by actor id, role, and account id", () => {
    expect(accountQueryKeys.detail(admin1, "user_1")).not.toEqual(
      accountQueryKeys.detail(admin2, "user_1"),
    );
    expect(accountQueryKeys.detail(admin1, "user_1")).not.toEqual(
      accountQueryKeys.detail(superadmin1, "user_1"),
    );
    expect(accountQueryKeys.detail(admin1, "user_1")).not.toEqual(
      accountQueryKeys.detail(admin1, "user_2"),
    );
  });

  it("scopes lookup keys by actor id and role", () => {
    expect(accountQueryKeys.lookup(admin1, "maria")).not.toEqual(
      accountQueryKeys.lookup(admin2, "maria"),
    );
    expect(accountQueryKeys.lookup(admin1, "maria")).not.toEqual(
      accountQueryKeys.lookup({ id: "admin_1", role: "superadmin" }, "maria"),
    );
  });

  it("exposes per-viewer roots that prefix-match that viewer's keys only", () => {
    const listKey = accountQueryKeys.list(admin1, { page: 1 });
    const detailKey = accountQueryKeys.detail(admin1, "user_1");
    const lookupKey = accountQueryKeys.lookup(admin1, "maria");

    expect(listKey.slice(0, accountQueryKeys.listRoot(admin1).length)).toEqual(
      accountQueryKeys.listRoot(admin1),
    );
    expect(
      detailKey.slice(0, accountQueryKeys.detailRoot(admin1).length),
    ).toEqual(accountQueryKeys.detailRoot(admin1));
    expect(
      lookupKey.slice(0, accountQueryKeys.lookupRoot(admin1).length),
    ).toEqual(accountQueryKeys.lookupRoot(admin1));

    expect(accountQueryKeys.listRoot(admin1)).not.toEqual(
      accountQueryKeys.listRoot(admin2),
    );
    expect(accountQueryKeys.forViewer(admin1)).toEqual([
      accountQueryKeys.listRoot(admin1),
      accountQueryKeys.detailRoot(admin1),
      accountQueryKeys.lookupRoot(admin1),
    ]);
  });
});
