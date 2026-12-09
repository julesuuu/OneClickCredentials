import { redirect } from "next/navigation";
import AppointmentsManager from "./AppointmentsManager";

export default async function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { tab } = await searchParams;
  if ((Array.isArray(tab) ? tab[0] : tab) === "availability") {
    redirect("/admin/availability");
  }
  return <AppointmentsManager />;
}
