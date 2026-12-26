"use server";

import prisma from "@/lib/prisma";
import { TERMINAL_REQUEST_STATUSES } from "@/lib/request-rules";
import { getRequestFlow } from "./flow-data";

export async function getEditOptions(requestId: string, revision: number) {
  if (typeof requestId !== "string" || !requestId || !Number.isSafeInteger(revision)) {
    return null;
  }
  // Recheck ownership and eligibility in this action's own request.
  const flow = await getRequestFlow(requestId);
  if (!flow?.canEdit || flow.revision !== revision) return null;

  const [documentTypes, blocked] = await Promise.all([
    prisma.documentType.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, description: true, price: true },
    }),
    prisma.documentRequest.findMany({
      where: {
        userId: flow.studentId,
        id: { not: requestId },
        status: { notIn: [...TERMINAL_REQUEST_STATUSES] },
      },
      select: { items: { select: { documentTypeId: true } } },
    }),
  ]);
  const ids = blocked.flatMap((row) => row.items.map((item) => item.documentTypeId));
  return { documentTypes, blockedDocumentTypeIds: Array.from(new Set(ids)) };
}
