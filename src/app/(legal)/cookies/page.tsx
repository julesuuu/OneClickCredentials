import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { CookiePolicy } from "./cookies";

export const metadata = { title: "Cookie Policy" };

export default async function CookiePolicyPage() {
  const destination = await resolveAuthDestination();
  if (destination === "/dashboard") {
    redirect("/dashboard/cookies");
  }
  if (destination === "/admin") {
    redirect("/admin/cookies");
  }
  return <CookiePolicy />;
}
