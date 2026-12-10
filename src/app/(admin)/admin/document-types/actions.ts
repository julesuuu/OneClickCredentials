"use server";

import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import { listDocumentTypes } from "./data";
import type { ActionResult } from "./types";

const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_PRICE = 500000;

/**
 * Next.js replaces the message of a thrown server action error with a generic
 * sentence in production builds, so expected failures travel back as values
 * while only unexpected ones are logged and generalised.
 */
class ActionMessage extends Error {}

function userError(message: string): never {
  throw new ActionMessage(message);
}

function failure(error: unknown, fallback: string): ActionResult {
  if (error instanceof ActionMessage) {
    return { success: false, error: error.message };
  }

  console.error(error);
  return { success: false, error: fallback };
}

function readName(value: FormDataEntryValue | null): string {
  const name = String(value ?? "").trim();

  if (!name) {
    userError("Enter a name for this document type.");
  }

  if (name.length > MAX_NAME_LENGTH) {
    userError(`Keep the name under ${MAX_NAME_LENGTH} characters.`);
  }

  return name;
}

function readDescription(value: FormDataEntryValue | null): string | null {
  const description = String(value ?? "").trim();

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    userError(
      `Keep the description under ${MAX_DESCRIPTION_LENGTH} characters.`,
    );
  }

  return description || null;
}

function readPrice(value: FormDataEntryValue | null): number {
  const raw = String(value ?? "").trim();
  const price = Number(raw);

  if (!raw || !Number.isFinite(price) || !Number.isInteger(price)) {
    userError("Enter the price per copy in whole pesos, for example 150.");
  }

  if (price < 0) {
    userError("The price cannot be negative.");
  }

  if (price > MAX_PRICE) {
    userError(`Keep the price under ₱${MAX_PRICE.toLocaleString()}.`);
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
    userError(`A document type named “${name}” already exists.`);
  }
}

export async function getDocumentTypes() {
  return await listDocumentTypes();
}

export async function createDocumentType(
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  try {
    const name = readName(formData.get("name"));
    const description = readDescription(formData.get("description"));
    const price = readPrice(formData.get("price"));
    const isActive = readIsActive(formData.get("isActive"));

    await assertNameAvailable(name);

    await prisma.documentType.create({
      data: { name, description, price, isActive },
    });

    return { success: true };
  } catch (error) {
    return failure(error, "Could not add the document type. Try again.");
  }
}

export async function updateDocumentType(
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  try {
    const id = String(formData.get("id") ?? "");
    const name = readName(formData.get("name"));
    const description = readDescription(formData.get("description"));
    const price = readPrice(formData.get("price"));
    const isActive = readIsActive(formData.get("isActive"));

    if (!id) {
      userError("Choose a document type to update.");
    }

    await assertNameAvailable(name, id);

    await prisma.documentType.update({
      where: { id },
      data: { name, description, price, isActive },
    });

    return { success: true };
  } catch (error) {
    return failure(error, "Could not save the document type. Try again.");
  }
}

export async function deleteDocumentType(id: string): Promise<ActionResult> {
  await requireAdmin();

  try {
    if (!id) {
      userError("Choose a document type to delete.");
    }

    const documentType = await prisma.documentType.findUnique({
      where: { id },
      select: {
        name: true,
        _count: { select: { requestItems: true } },
      },
    });

    if (!documentType) {
      userError("That document type no longer exists.");
    }

    if (documentType._count.requestItems > 0) {
      userError(
        `“${documentType.name}” is used by ${
          documentType._count.requestItems
        } ${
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
        userError(
          `“${documentType.name}” is used by existing requests. Disable it instead of deleting it.`,
        );
      }
      throw error;
    }

    return { success: true };
  } catch (error) {
    return failure(error, "Could not delete the document type. Try again.");
  }
}

export async function toggleDocumentTypeActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  await requireAdmin();

  try {
    if (!id) {
      userError("Choose a document type to update.");
    }

    await prisma.documentType.update({
      where: { id },
      data: { isActive },
    });

    return { success: true };
  } catch (error) {
    return failure(error, "Could not change the document type. Try again.");
  }
}
