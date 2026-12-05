import { redirect } from "next/navigation";

export default async function PaymentsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ canceled?: string }>;
}) {
  const { canceled } = await searchParams;
  redirect(canceled === "1" ? "/dashboard/transactions?canceled=1" : "/dashboard/transactions");
}
