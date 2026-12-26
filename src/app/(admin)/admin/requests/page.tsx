import { HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "next/navigation";
import { legacyPaymentHref } from "../workspace-links";
import { prefetchQueue } from "./queue-prefetch";
import RequestsManager from "./RequestsManager";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const destination = legacyPaymentHref(params);
  if (destination) redirect(destination);
  return (
    <HydrationBoundary state={await prefetchQueue(params, false)}>
      <RequestsManager />
    </HydrationBoundary>
  );
}
