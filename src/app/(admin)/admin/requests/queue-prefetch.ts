import "server-only";
import { dehydrate, QueryClient } from "@tanstack/react-query";
import { queueFilters } from "./queue-filters";
import { requestOptions, summaryOptions } from "./queue-options";

export async function prefetchQueue(
  query: Record<string, string | string[] | undefined>,
  paymentView: boolean,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) params.set(key, first);
  }
  const filters = queueFilters(params, paymentView);
  // One cache per render. Only successful reads are sent to the browser;
  // a failed read can still use the manager's independent retry controls.
  const client = new QueryClient();
  await Promise.all([
    client.prefetchQuery(requestOptions(filters)),
    paymentView && client.prefetchQuery(summaryOptions),
  ]);
  return dehydrate(client);
}
