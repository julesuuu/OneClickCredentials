import { redirect } from "next/navigation";
import { legacyPaymentHref } from "../workspace-links";
import RequestsManager from "./RequestsManager";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const destination = legacyPaymentHref(await searchParams);
  if (destination) redirect(destination);
  return <RequestsManager />;
}
