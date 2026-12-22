import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearDrafts, readDraft, writeDraft, syncDraftOwner } from "./draft";

const draft = { documentIds: ["1"], submitToken: "token" };
const items = new Map<string, string>();

beforeEach(() => {
  items.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  });
  writeDraft("student", draft);
});

afterEach(() => {
  clearDrafts();
  vi.unstubAllGlobals();
});

it("same-tab refresh keeps token", async () => {
  vi.resetModules();
  const refreshed = await import("./draft");
  refreshed.syncDraftOwner("student");
  expect(refreshed.readDraft("student")).toEqual(draft);
});

it("sign-out clears drafts", () => {
  items.set("unrelated", "keep");
  syncDraftOwner(null);
  expect(readDraft("student")).toBeNull();
  expect([...items.values()]).toEqual(["keep"]);
});

it("other student sees nothing", () => {
  expect(readDraft("other")).toBeNull();
  syncDraftOwner("other");
  expect(readDraft("student")).toBeNull();
});

it("blocked storage uses memory", () => {
  vi.stubGlobal("sessionStorage", undefined);
  writeDraft("student", draft);
  expect(readDraft("student")).toEqual(draft);
  syncDraftOwner("other");
  expect(readDraft("student")).toBeNull();
});

it.each(["{", "null", '["1",1]', '["1","1"]', '[" "]'])(
  "rejects corrupt data %s",
  (invalid) => {
    for (const [key, value] of items) {
      items.set(key, value.replace('["1"]', invalid));
    }
    expect(readDraft("student")).toBeNull();
  },
);
