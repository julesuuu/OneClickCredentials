import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { PrivacyPolicy } from "./privacy-policy";

export const metadata = { title: "Privacy Policy" };

export default async function PrivacyPage() {
  const destination = await resolveAuthDestination();
  if (destination === "/dashboard") {
    redirect("/dashboard/privacy-policy");
  }
  if (destination === "/admin") {
    redirect("/admin/privacy-policy");
  }
  return <PrivacyPolicy />;
}
