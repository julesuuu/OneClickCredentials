import { paymentViewFor, queuePageNumber } from "../workspace-links";

export const paymentStatuses = ["Pending", "Paid", "Failed", "Refunded", "Cancelled"];
export const requestStatuses = [
  "Pending",
  "Processing",
  "Ready",
  "Completed",
  "Rejected",
  "Cancelled",
];

export function queueFilters(params: Pick<URLSearchParams, "get">, paymentView: boolean) {
  const rawStatus = params.get("status");
  const statuses = paymentView ? paymentStatuses : requestStatuses;
  const view = paymentView ? paymentViewFor(params.get("view"), rawStatus) : "all";
  const rawMethod = view === "review" || view === "history" ? params.get("method") : null;
  const method = rawMethod === "GCash" ? "Online" : rawMethod;
  return {
    view,
    method: method === "Cash" || method === "Online" ? method : "",
    status: statuses.find((s) => s === rawStatus) ?? "",
    sort: params.get("sort") === "oldest" ? "oldest" : "newest",
    date: params.get("date") ?? "",
    search: params.get("q") ?? "",
    page: queuePageNumber(params.get("page")),
  } as const;
}
