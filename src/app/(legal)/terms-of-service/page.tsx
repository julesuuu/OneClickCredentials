import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { TermsOfService } from "./terms-of-service";

export const metadata = { title: "Terms of Service" };

export default async function TermsPage() {
  const destination = await resolveAuthDestination();
  if (destination === "/dashboard") {
    redirect("/dashboard/terms-of-service");
  }
  if (destination === "/admin") {
    redirect("/admin/terms-of-service");
  }
  return <TermsOfService />;
}
