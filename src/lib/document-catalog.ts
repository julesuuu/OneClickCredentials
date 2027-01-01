import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import prisma from "@/lib/prisma";

export const DOCUMENT_CATALOG_TAG = "active-document-types";

// The Next.js data cache can survive a deployment or a change of Neon branch.
const databaseKey = createHash("sha256").update(process.env.PG_DATABASE_URL ?? "").digest("hex");

// Eligibility is student-specific. Confirmation rechecks prices and availability
// inside the transaction even when this display list is cached.
export const getActiveDocumentTypes = unstable_cache(
  async () =>
    prisma.documentType.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, description: true, price: true },
    }),
  [DOCUMENT_CATALOG_TAG, databaseKey],
  { tags: [DOCUMENT_CATALOG_TAG], revalidate: 60 },
);
