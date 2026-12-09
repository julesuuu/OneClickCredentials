import { redirect } from "next/navigation";
import { legacyPaymentHref } from "../workspace-links";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const { status } = await searchParams;
  redirect(legacyPaymentHref(Array.isArray(status) ? status[0] : status));
}
