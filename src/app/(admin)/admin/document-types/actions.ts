"use server";

import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";

const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_PRICE = 500000;

function readName(value: FormDataEntryValue | null): string {
  const name = String(value ?? "").trim();

  if (!name) {
    throw new Error("Enter a name for this document type.");
  }

  if (name.length > MAX_NAME_LENGTH) {
    throw new Error(`Keep the name under ${MAX_NAME_LENGTH} characters.`);
  }

  return name;
}

function readDescription(value: FormDataEntryValue | null): string | null {
  const description = String(value ?? "").trim();

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    throw new Error(
      `Keep the description under ${MAX_DESCRIPTION_LENGTH} characters.`,
    );
  }

  return description || null;
}

function readPrice(value: FormDataEntryValue | null): number {
  const raw = String(value ?? "").trim();
  const price = Number(raw);

  if (!raw || !Number.isFinite(price) || !Number.isInteger(price)) {
    throw new Error("Enter the price per copy in whole pesos, for example 150.");
  }

  if (price < 0) {
    throw new Error("The price cannot be negative.");
  }

  if (price > MAX_PRICE) {
    throw new Error(`Keep the price under ₱${MAX_PRICE.toLocaleString()}.`);
  }

  return price;
}

function readIsActive(value: FormDataEntryValue | null): boolean {
  return String(value) === "true";
}

async function assertNameAvailable(name: string, excludeId?: string) {
  const existing = await prisma.documentType.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new Error(`A document type named “${name}” already exists.`);
  }
}

export async function getDocumentTypes() {
  await requireAdmin();

  return await prisma.documentType.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { requestItems: true } } },
  });
}

export async function createDocumentType(formData: FormData) {
  await requireAdmin();

  const name = readName(formData.get("name"));
  const description = readDescription(formData.get("description"));
  const price = readPrice(formData.get("price"));
  const isActive = readIsActive(formData.get("isActive"));

  await assertNameAvailable(name);

  await prisma.documentType.create({
    data: { name, description, price, isActive },
  });

  return { success: true };
}

export async function updateDocumentType(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const name = readName(formData.get("name"));
  const description = readDescription(formData.get("description"));
  const price = readPrice(formData.get("price"));
  const isActive = readIsActive(formData.get("isActive"));

  if (!id) {
    throw new Error("Choose a document type to update.");
  }

  await assertNameAvailable(name, id);

  await prisma.documentType.update({
    where: { id },
    data: { name, description, price, isActive },
  });

  return { success: true };
}

export async function deleteDocumentType(id: string) {
  await requireAdmin();

  if (!id) {
    throw new Error("Choose a document type to delete.");
  }

  const documentType = await prisma.documentType.findUnique({
    where: { id },
    select: {
      name: true,
      _count: { select: { requestItems: true } },
    },
  });

  if (!documentType) {
    throw new Error("That document type no longer exists.");
  }

  if (documentType._count.requestItems > 0) {
    throw new Error(
      `“${documentType.name}” is used by ${documentType._count.requestItems} ${
        documentType._count.requestItems === 1 ? "request" : "requests"
      }. Disable it instead of deleting it.`,
    );
  }

  try {
    await prisma.documentType.delete({ where: { id } });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new Error(
        `“${documentType.name}” is used by existing requests. Disable it instead of deleting it.`,
      );
    }
    throw error;
  }

  return { success: true };
}

export async function toggleDocumentTypeActive(id: string, isActive: boolean) {
  await requireAdmin();

  if (!id) {
    throw new Error("Choose a document type to update.");
  }

  await prisma.documentType.update({
    where: { id },
    data: { isActive },
  });

  return { success: true };
}
