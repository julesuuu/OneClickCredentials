import { redirect } from "next/navigation";
import { resolveStudentProfileUserId } from "../accounts/actions";

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>;
}) {
  const { student } = await searchParams;
  if (student) {
    const userId = await resolveStudentProfileUserId(student);
    if (userId) redirect(`/admin/accounts?account=${userId}`);
  }
  redirect("/admin/accounts");
}
