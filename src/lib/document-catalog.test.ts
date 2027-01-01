import { afterEach, expect, it, vi } from "vitest";
import { unstable_cache } from "next/cache";

const findMany = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({
  unstable_cache: vi.fn((read) => read),
}));
vi.mock("@/lib/prisma", () => ({ default: { documentType: { findMany } } }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.resetModules();
});

it("caches only the shared, active document list for a minute", async () => {
  const { getActiveDocumentTypes } = await import("./document-catalog");
  findMany.mockResolvedValueOnce([]);
  await getActiveDocumentTypes();

  expect(unstable_cache).toHaveBeenCalledWith(expect.any(Function), expect.any(Array), {
    tags: ["active-document-types"],
    revalidate: 60,
  });
  expect(findMany).toHaveBeenCalledWith({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, description: true, price: true },
  });
});

it("separates deployments that use different databases without putting secrets in keys", async () => {
  for (const branch of ["alpha", "beta"]) {
    vi.stubEnv("PG_DATABASE_URL", `postgres://app:secret@ep-${branch}-pooler.test.neon.tech/db`);
    await import("./document-catalog");
    vi.resetModules();
  }
  const keys = vi.mocked(unstable_cache).mock.calls.map(([, key]) => key);
  expect(keys).toHaveLength(2);
  expect(keys[0]).not.toEqual(keys[1]);
  expect(JSON.stringify(keys)).not.toContain("secret");
});
