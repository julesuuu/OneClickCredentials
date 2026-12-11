import { redirect } from "next/navigation";
import { requireFreshSession, requireStudent } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";
import prisma from "@/lib/prisma";
import { NewRequestForm } from "./NewRequestForm";
import { getBlockedDocumentTypeIds } from "../actions";

export default async function NewRequestPage() {
  let session;
  try {
    session = await requireStudent();
  } catch {
    let destination = "/auth/sign-in";
    try {
      const fresh = await requireFreshSession();
      const role = normalizeRole(fresh.user.role);
      destination = fresh.session.impersonatedBy
        ? "/dashboard"
        : role
          ? getRoleHome(role)
          : "/auth/sign-in";
    } catch {
      destination = "/auth/sign-in";
    }
    redirect(destination);
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { isProfileComplete: true },
  });

  if (!profile?.isProfileComplete) {
    redirect("/dashboard/onboarding");
  }

  const documentTypes = await prisma.documentType.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
    },
  });

  const blockedDocumentTypeIds = await getBlockedDocumentTypeIds();

  return (
    <NewRequestForm
      blockedDocumentTypeIds={blockedDocumentTypeIds}
      documentTypes={documentTypes.map((d) => ({
        id: d.id,
        name: d.name,
        description: d.description,
        price: d.price,
      }))}
    />
  );
}
