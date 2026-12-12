import { DataProtection } from "@/app/(legal)/data-protection/data-protection";

export const metadata = { title: "Data Protection" };

export default function DataProtectionPage() {
  return <DataProtection basePath="/dashboard" />;
}
