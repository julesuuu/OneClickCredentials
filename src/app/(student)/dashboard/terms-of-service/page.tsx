import { TermsOfService } from "@/app/(legal)/terms-of-service/terms-of-service";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return <TermsOfService basePath="/dashboard" />;
}
