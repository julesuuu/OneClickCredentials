"use server";

import { updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth-guards";
import { DOCUMENT_CATALOG_TAG } from "@/lib/document-catalog";
import prisma from "@/lib/prisma";

interface DocumentTypeFormValues {
  id?: string;
  name: string;
  description: string | null;
  price: number;
}

function parseDocumentTypeForm(
  formData: FormData,
  { requireId }: { requireId: boolean },
): DocumentTypeFormValues {
  const idValue = formData.get("id");
  const id = typeof idValue === "string" ? idValue : "";
  const nameValue = formData.get("name");
  const name = typeof nameValue === "string" ? nameValue.trim() : "";
  const descriptionValue = formData.get("description");
  const description =
    typeof descriptionValue === "string" && descriptionValue
      ? descriptionValue
      : null;
  const price = parseFloat(formData.get("price") as string);

  if ((requireId && !id) || !name || !Number.isFinite(price) || price <= 0) {
    throw new Error(
      requireId
        ? "ID, name and a positive price are required"
        : "Name and a positive price are required",
    );
  }

  return { id: requireId ? id : undefined, name, description, price };
}

export async function getDocumentTypes() {
  await requireAdmin();

  return await prisma.documentType.findMany({
    orderBy: { createdAt: "desc" },
  });
}

export async function createDocumentType(formData: FormData) {
  await requireAdmin();
  const { name, description, price } = parseDocumentTypeForm(formData, {
    requireId: false,
  });

  await prisma.documentType.create({
    data: {
      name,
      description,
      price,
      isActive: (formData.get("isActive") ?? "true") === "true",
    },
  });
  updateTag(DOCUMENT_CATALOG_TAG);

  return { success: true };
}

export async function updateDocumentType(formData: FormData) {
  await requireAdmin();
  const { id, name, description, price } = parseDocumentTypeForm(formData, {
    requireId: true,
  });
  const isActive = formData.get("isActive") === "true";

  await prisma.documentType.update({
    where: { id },
    data: {
      name,
      description,
      price,
      isActive,
    },
  });
  updateTag(DOCUMENT_CATALOG_TAG);

  return { success: true };
}

export async function deleteDocumentType(id: string) {
  await requireAdmin();

  await prisma.documentType.delete({
    where: { id },
  });
  updateTag(DOCUMENT_CATALOG_TAG);

  return { success: true };
}

export async function toggleDocumentTypeActive(id: string, isActive: boolean) {
  await requireAdmin();

  await prisma.documentType.update({
    where: { id },
    data: { isActive },
  });
  updateTag(DOCUMENT_CATALOG_TAG);

  return { success: true };
}
