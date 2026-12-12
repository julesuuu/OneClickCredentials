import { PrivacyPolicy } from "@/app/(legal)/privacy-policy/privacy-policy";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return <PrivacyPolicy basePath="/dashboard" />;
}
