import { hydrate, QueryClient, QueryObserver } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { getPaymentSummary, getRequestPage } from "./actions";
import { queueFilters } from "./queue-filters";
import { requestOptions, summaryOptions } from "./queue-options";
import { prefetchQueue } from "./queue-prefetch";

vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({
  getRequestPage: vi.fn(),
  getPaymentSummary: vi.fn(),
}));

const page = { rows: [], hasNext: false };
const summary = {
  methods: ["Cash"],
  totals: { collected: 300, outstanding: 0, pending: 0 },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getRequestPage).mockResolvedValue(page);
  vi.mocked(getPaymentSummary).mockResolvedValue(summary);
});

it("uses the same filters for server links and browser searches", () => {
  const browser = new URLSearchParams(
    "status=Paid&status=Failed&method=Cash&page=3&q=Ana&sort=oldest&date=2026-12-20",
  );
  const filters = queueFilters(browser, true);
  expect(filters).toEqual({
    view: "history", method: "Cash", page: 3, search: "Ana", status: "Paid",
    sort: "oldest", date: "2026-12-20",
  });
  expect(queueFilters(new URLSearchParams("page=-1&status=invalid&method=Cash"), false))
    .toMatchObject({ view: "all", method: "", page: 1, status: "" });
});

it.each([
  ["method=Cash", "Cash"],
  ["view=review&method=Online", "Online"],
  ["view=history&method=GCash", "Online"],
  ["view=history&method=unknown", ""],
  ["view=exceptions&method=Cash", ""],
])("selects the payment method for %s", (query, method) => {
  expect(queueFilters(new URLSearchParams(query), true).method).toBe(method);
});

it("starts both payment reads before either resolves and hydrates both keys", async () => {
  let release!: () => void;
  vi.mocked(getRequestPage).mockReturnValueOnce(new Promise(resolve => {
    release = () => resolve(page);
  }));
  const pending = prefetchQueue({ status: ["Paid", "Failed"], page: "3", method: "Cash" }, true);
  expect(getPaymentSummary).toHaveBeenCalledOnce();
  release();
  const client = new QueryClient();
  hydrate(client, await pending);
  const filters = queueFilters(new URLSearchParams("status=Paid&page=3&method=Cash"), true);
  expect(getRequestPage).toHaveBeenCalledWith(filters);
  expect(client.getQueryData(requestOptions(filters).queryKey)).toEqual(page);
  expect(client.getQueryData(summaryOptions.queryKey)).toEqual(summary);
});

it("skips repeat reads on mount and refreshes both queries after invalidation", async () => {
  const client = new QueryClient();
  hydrate(client, await prefetchQueue({}, true));
  const filters = queueFilters(new URLSearchParams(), true);
  const list = new QueryObserver(client, requestOptions(filters));
  const totals = new QueryObserver(client, summaryOptions);
  const stopList = list.subscribe(() => {});
  const stopTotals = totals.subscribe(() => {});
  try {
    expect(getRequestPage).toHaveBeenCalledOnce();
    expect(getPaymentSummary).toHaveBeenCalledOnce();
    await client.invalidateQueries({ queryKey: ["admin-requests"] });
    expect(getRequestPage).toHaveBeenCalledTimes(2);
    expect(getPaymentSummary).toHaveBeenCalledTimes(2);
  } finally {
    stopList();
    stopTotals();
    client.clear();
  }
});

it("keeps request pages isolated and skips the ledger", async () => {
  const first = await prefetchQueue({ q: "Ana" }, false);
  const second = await prefetchQueue({ q: "Ben" }, false);
  expect(getPaymentSummary).not.toHaveBeenCalled();
  expect(first.queries).toHaveLength(1);
  expect(second.queries).toHaveLength(1);
  expect(second.queries[0].queryKey).not.toEqual(first.queries[0].queryKey);
});

it("preserves the payment list when summary prefetch fails", async () => {
  vi.mocked(getPaymentSummary).mockRejectedValueOnce(new Error("unavailable"));
  const state = await prefetchQueue({ view: "exceptions" }, true);
  expect(state.queries).toHaveLength(1);
  expect(state.queries[0].state.data).toEqual(page);
});
