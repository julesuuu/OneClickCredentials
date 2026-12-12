import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { DataProtection } from "./data-protection";

export default async function DataProtectionPage() {
  if ((await resolveAuthDestination()) === "/dashboard") {
    redirect("/dashboard/data-protection");
  }
  return <DataProtection />;
}
