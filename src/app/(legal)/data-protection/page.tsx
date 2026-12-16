import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { DataProtection } from "./data-protection";

export const metadata = { title: "Data Protection" };

export default async function DataProtectionPage() {
  const destination = await resolveAuthDestination();
  if (destination === "/dashboard") {
    redirect("/dashboard/data-protection");
  }
  if (destination === "/admin") {
    redirect("/admin/data-protection");
  }
  return <DataProtection />;
}
