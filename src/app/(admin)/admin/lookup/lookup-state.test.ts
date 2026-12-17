import { describe, expect, it } from "vitest";
import {
  initialLookupState,
  lookupReducer,
  recordHrefForSelection,
} from "./lookup-state";
import type { AdminLookupResult } from "./types";

const student: AdminLookupResult = {
  kind: "student",
  id: "s1",
  label: "Juan",
  description: "2024-001",
  userId: "u1",
};
const request: AdminLookupResult = {
  kind: "request",
  id: "r1",
  label: "REQ-1",
  description: "Pending",
  userId: "u1",
};
const appointment: AdminLookupResult = {
  kind: "appointment",
  id: "a1",
  label: "Juan",
  description: "Dec 18, 2026 · AM · Scheduled",
  userId: "u1",
};

describe("lookupReducer", () => {
  it("starts empty with no selection", () => {
    expect(initialLookupState).toEqual({
      text: "",
      query: "",
      results: null,
      selection: null,
      tab: "account",
    });
  });

  it("trims query and clears selection/results when text changes", () => {
    const selected = lookupReducer(initialLookupState, {
      type: "select",
      result: student,
    });
    const next = lookupReducer(selected, { type: "text", text: "  Juan  " });
    expect(next).toEqual({
      text: "  Juan  ",
      query: "Juan",
      results: null,
      selection: null,
      tab: "account",
    });
  });

  it("ignores stale results for an older query", () => {
    const typed = lookupReducer(initialLookupState, {
      type: "text",
      text: "Juan",
    });
    const stale = lookupReducer(typed, {
      type: "results",
      query: "Jua",
      results: [student],
    });
    expect(stale.results).toBeNull();
    const fresh = lookupReducer(typed, {
      type: "results",
      query: "Juan",
      results: [student],
    });
    expect(fresh.results).toEqual([student]);
  });

  it.each([
    [student, "account"],
    [request, "requests"],
    [appointment, "appointments"],
  ] as const)("opens %s on the %s tab", (result, expectedTab) => {
    const next = lookupReducer(initialLookupState, {
      type: "select",
      result,
    });
    expect(next.selection).toEqual({
      kind: result.kind,
      id: result.id,
      userId: result.userId,
      initialTab: expectedTab,
    });
    expect(next.tab).toBe(expectedTab);
  });

  it("switches tabs and returns to cached results on close", () => {
    let state = lookupReducer(initialLookupState, {
      type: "text",
      text: "Juan",
    });
    state = lookupReducer(state, {
      type: "results",
      query: "Juan",
      results: [student],
    });
    state = lookupReducer(state, { type: "select", result: request });
    state = lookupReducer(state, { type: "tab", tab: "appointments" });
    expect(state.tab).toBe("appointments");
    state = lookupReducer(state, { type: "close" });
    expect(state.selection).toBeNull();
    expect(state.tab).toBe("account");
    expect(state.results).toEqual([student]);
  });
});

describe("recordHrefForSelection", () => {
  it("links each selection kind to its own page", () => {
    expect(
      recordHrefForSelection({ kind: "student", id: "s1", userId: "u1" }),
    ).toBe("/admin/accounts?account=u1");
    expect(
      recordHrefForSelection({ kind: "request", id: "r1", userId: "u1" }),
    ).toBe("/admin/requests?request=r1");
    expect(
      recordHrefForSelection({ kind: "appointment", id: "a1", userId: "u1" }),
    ).toBe("/admin/appointments?booking=a1");
  });
});
