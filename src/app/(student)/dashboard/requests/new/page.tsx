import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  isAuthError,
  logAndRethrowAuthError,
  requireStudent,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { NewRequestForm } from "./NewRequestForm";
import { getBlockedDocumentTypeIds } from "../actions";

export const metadata: Metadata = { title: "Request documents" };

export default async function NewRequestPage() {
  let session;
  try {
    session = await requireStudent();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("New request page guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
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
