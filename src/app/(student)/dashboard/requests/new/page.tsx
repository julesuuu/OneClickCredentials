import { redirect } from "next/navigation";

export default function NewRequestRedirectPage() {
  redirect("/dashboard/applications/new");
}
