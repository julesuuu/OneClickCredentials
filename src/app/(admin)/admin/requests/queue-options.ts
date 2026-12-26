import { queryOptions } from "@tanstack/react-query";
import { getPaymentSummary, getRequestPage } from "./actions";
import type { queueFilters } from "./queue-filters";

// Avoid a second request on hydration. Explicit invalidation still wins.
const QUEUE_STALE_TIME = 15_000;

export function requestOptions(filters: ReturnType<typeof queueFilters>) {
  return queryOptions({
    queryKey: ["admin-requests", filters] as const,
    queryFn: () => getRequestPage(filters),
    staleTime: QUEUE_STALE_TIME,
  });
}

export const summaryOptions = queryOptions({
  queryKey: ["admin-requests", "payment-summary"] as const,
  queryFn: () => getPaymentSummary(),
  staleTime: QUEUE_STALE_TIME,
});
