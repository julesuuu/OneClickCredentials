import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { PrivacyPolicy } from "./privacy-policy";

export default async function PrivacyPage() {
  if ((await resolveAuthDestination()) === "/dashboard") {
    redirect("/dashboard/privacy-policy");
  }
  return <PrivacyPolicy />;
}
