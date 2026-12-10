import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import type { DocumentTypeRow } from "./types";

/**
 * The single read path for the catalogue. The page and the client's refetch
 * both use it, so a snapshot can never differ from a refresh.
 */
export async function listDocumentTypes(): Promise<DocumentTypeRow[]> {
  await requireAdmin();

  const rows = await prisma.documentType.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { requestItems: true } } },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    requestCount: row._count.requestItems,
  }));
}
