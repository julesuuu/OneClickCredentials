import { CookiePolicy } from "@/app/(legal)/cookies/cookies";

export const metadata = { title: "Cookie Policy" };

export default function CookiePolicyPage() {
  return <CookiePolicy basePath="/dashboard" />;
}
