import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  isAuthError,
  logAndRethrowAuthError,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import { getActiveDocumentTypes } from "@/lib/document-catalog";
import {
  getProfileCompletion,
  requireStudentForRender,
} from "../../student-render";
import { NewRequestForm } from "./NewRequestForm";
import { getBlockedDocumentTypeIds } from "../actions";

export const metadata: Metadata = { title: "Request documents" };

export default async function NewRequestPage() {
  let session;
  try {
    session = await requireStudentForRender();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("New request page guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  if (!(await getProfileCompletion(session.user.id))) {
    redirect("/dashboard/onboarding");
  }

  const [documentTypes, blockedDocumentTypeIds] = await Promise.all([
    getActiveDocumentTypes(),
    getBlockedDocumentTypeIds(),
  ]);

  return (
    <NewRequestForm
      key={session.user.id}
      studentId={session.user.id}
      blockedDocumentTypeIds={blockedDocumentTypeIds}
      documentTypes={documentTypes}
    />
  );
}
