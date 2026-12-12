import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { TermsOfService } from "./terms-of-service";

export default async function TermsPage() {
  if ((await resolveAuthDestination()) === "/dashboard") {
    redirect("/dashboard/terms-of-service");
  }
  return <TermsOfService />;
}
