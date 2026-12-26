import { HydrationBoundary } from "@tanstack/react-query";
import { prefetchQueue } from "../requests/queue-prefetch";
import RequestsManager from "../requests/RequestsManager";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <HydrationBoundary state={await prefetchQueue(await searchParams, true)}>
      <RequestsManager paymentView />
    </HydrationBoundary>
  );
}
