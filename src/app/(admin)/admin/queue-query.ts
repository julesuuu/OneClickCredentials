import { z } from "zod";
import { parseDateOnly } from "@/lib/appointment-rules";

const PAGE_SIZE = 10;

export const queueQuery = z.object({
  page: z.number().int().min(1).max(100_000_000),
  search: z.string().trim().max(320),
  date: z.string().max(10),
  status: z.string().max(32),
  sort: z.enum(["earliest", "latest", "oldest", "newest"]),
});

export function pageWindow(page: number) {
  return { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE + 1 };
}

export function queuePage<T>(rows: T[]) {
  return { rows: rows.slice(0, PAGE_SIZE), hasNext: rows.length > PAGE_SIZE };
}

export function containsText(search: string) {
  // Prisma uses PostgreSQL ILIKE. Treat wildcard characters as literal input.
  return {
    contains: search.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
}

export function manilaDay(date: string) {
  const midnight = parseDateOnly(date).getTime() - 8 * 60 * 60 * 1000;
  return { gte: new Date(midnight), lt: new Date(midnight + 86_400_000) };
}
