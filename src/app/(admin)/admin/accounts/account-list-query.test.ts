import { expect, it } from "vitest";
import { readAccountListQuery } from "./account-list-query";

const params = new URLSearchParams("q=Lee&role=regular&profile=has&banned=active");

it("keeps admin search independent of hidden filters and legacy links", () => {
  for (const query of [params, new URLSearchParams("q=Lee&type=student")]) {
    expect(readAccountListQuery(query, false)).toMatchObject({
      search: "Lee",
      role: "all",
      profile: "all",
      banned: "all",
    });
  }
});

it("retains all three filters for superadmins", () => {
  expect(readAccountListQuery(params, true)).toMatchObject({
    search: "Lee",
    role: "regular",
    profile: "has",
    banned: "active",
  });
});
