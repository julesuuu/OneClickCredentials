"use server";

import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { recordPaymentEvent } from "@/lib/payment-events";
import { sendStudentNotificationEmail } from "@/lib/email";
import { summarizeDocuments } from "@/lib/request-documents";
import { formatRequestReference } from "@/lib/request-reference";
import { headers } from "next/headers";

const MAX_DOCUMENTS = 10;

function p2002Target(error: Prisma.PrismaClientKnownRequestError): string {
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.join(",");
  return typeof target === "string" ? target : "";
}

export async function getDocumentTypes() {
  const types = await prisma.documentType.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
    },
  });

  return types;
}

export async function getMyDocumentRequests() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return [];
  }

  const requests = await prisma.documentRequest.findMany({
    where: { userId: session.user.id },
    include: {
      items: {
        include: {
          documentType: {
            select: { name: true, description: true, price: true },
          },
        },
      },
      payment: true,
      appointment: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return requests;
}

export async function createDocumentRequest(formData: FormData) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const submitToken = (formData.get("submitToken") as string | null) || null;
  const documentTypeIds = Array.from(
    new Set(
      formData
        .getAll("documentTypeId")
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );

  if (documentTypeIds.length === 0) {
    throw new Error("Select at least one document");
  }

  if (documentTypeIds.length > MAX_DOCUMENTS) {
    throw new Error(`You can request up to ${MAX_DOCUMENTS} documents at once`);
  }

  const documentTypes = await prisma.documentType.findMany({
    where: { id: { in: documentTypeIds }, isActive: true },
    select: { id: true, name: true, price: true },
  });

  if (documentTypes.length !== documentTypeIds.length) {
    throw new Error("One or more selected documents are no longer available");
  }

  const byId = new Map(documentTypes.map((type) => [type.id, type]));
  const ordered = documentTypeIds.map((id) => byId.get(id)!);
  const documentNames = ordered.map((type) => type.name);
  const totalPrice = ordered.reduce((sum, type) => sum + type.price, 0);

  try {
    const request = await prisma.$transaction(async (tx) => {
      const year = new Date().getFullYear();
      const [counter] = await tx.$queryRaw<{ lastNumber: number }[]>`
        INSERT INTO "requestReferenceCounter" ("year", "lastNumber")
        VALUES (${year}, 1)
        ON CONFLICT ("year") DO UPDATE
        SET "lastNumber" = "requestReferenceCounter"."lastNumber" + 1
        RETURNING "lastNumber"
      `;
      const referenceNumber = formatRequestReference(year, counter.lastNumber);

      const created = await tx.documentRequest.create({
        data: {
          userId: session.user.id,
          referenceNumber,
          totalPrice,
          status: "Pending",
          submitToken,
          items: {
            create: ordered.map((type) => ({
              documentTypeId: type.id,
              unitPrice: type.price,
            })),
          },
        },
      });

      const payment = await tx.payment.create({
        data: {
          documentRequestId: created.id,
          method: "Cash",
          amount: totalPrice,
          status: "Pending",
        },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: { referenceNumber: payment.id },
      });

      await recordPaymentEvent(tx, {
        paymentId: payment.id,
        type: "CREATED",
        fromStatus: null,
        toStatus: "Pending",
        amount: payment.amount,
        actor: {
          type: "Student",
          userId: session.user.id,
          name: session.user.name ?? session.user.email,
        },
        source: "request_created",
        message: "Payment created with document request.",
      });

      return created;
    });

    await sendStudentNotificationEmail({
      to: session.user.email,
      studentName: session.user.name ?? "Student",
      subject: `We received your ${summarizeDocuments(documentNames)} request`,
      title: "Request received",
      message: `We received your request for ${documentNames.join(", ")}. Choose a payment method to continue.`,
      tone: "info",
      badgeText: "Pending",
      details: [
        { label: "Reference", value: request.referenceNumber },
        { label: "Documents", value: documentNames.join(", ") },
        { label: "Total", value: `₱${totalPrice.toLocaleString()}` },
      ],
      actionLabel: "Continue your request",
      actionPath: `/dashboard/applications/${request.id}`,
    });

    return { success: true as const, requestId: request.id };
  } catch (error) {
    // A double submit reuses the token, so the unique index rejects the second
    // insert. Return the request the first attempt created instead of failing.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = p2002Target(error);

      if (submitToken && target.includes("submitToken")) {
        const existing = await prisma.documentRequest.findUnique({
          where: { submitToken },
          select: { id: true, userId: true },
        });

        if (existing && existing.userId === session.user.id) {
          return { success: true as const, requestId: existing.id };
        }
      }

      if (target.includes("referenceNumber")) {
        console.error(
          "Request reference collision; the reference counter may be out of sync.",
          error,
        );
        throw new Error(
          "Could not allocate a request reference. Please contact the registrar.",
        );
      }

      throw error;
    }

    throw error;
  }
}
