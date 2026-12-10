import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import {
  createDocumentType,
  deleteDocumentType,
  getDocumentTypes,
  toggleDocumentTypeActive,
  updateDocumentType,
} from "./actions";

vi.mock("@/lib/prisma", () => ({
  default: {
    documentType: {
      create: vi.fn(),
      delete: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth-guards", () => ({
  requireAdmin: vi.fn(),
}));

const requireAdminMock = requireAdmin as unknown as ReturnType<typeof vi.fn>;
const createMock = prisma.documentType.create as unknown as ReturnType<
  typeof vi.fn
>;
const deleteMock = prisma.documentType.delete as unknown as ReturnType<
  typeof vi.fn
>;
const findFirstMock = prisma.documentType.findFirst as unknown as ReturnType<
  typeof vi.fn
>;
const findManyMock = prisma.documentType.findMany as unknown as ReturnType<
  typeof vi.fn
>;
const findUniqueMock = prisma.documentType.findUnique as unknown as ReturnType<
  typeof vi.fn
>;
const updateMock = prisma.documentType.update as unknown as ReturnType<
  typeof vi.fn
>;

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.append(key, value);
  }
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockResolvedValue({
    user: { id: "admin_1", name: "Registrar Admin", email: "admin@oneclick.edu" },
  });
  findFirstMock.mockResolvedValue(null);
});

describe("admin guard", () => {
  it("refuses to read the catalogue without an admin session", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));

    await expect(getDocumentTypes()).rejects.toThrow("Forbidden");
    expect(findManyMock).not.toHaveBeenCalled();
  });

  it("refuses to create without an admin session", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));

    await expect(
      createDocumentType(formData({ name: "Diploma", price: "200" })),
    ).rejects.toThrow("Forbidden");
    expect(createMock).not.toHaveBeenCalled();
  });

  it("refuses to update without an admin session", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));

    await expect(
      updateDocumentType(
        formData({ id: "dt_1", name: "Diploma", price: "200" }),
      ),
    ).rejects.toThrow("Forbidden");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("refuses to delete without an admin session", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));

    await expect(deleteDocumentType("dt_1")).rejects.toThrow("Forbidden");
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("refuses to toggle without an admin session", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));

    await expect(toggleDocumentTypeActive("dt_1", false)).rejects.toThrow(
      "Forbidden",
    );
    expect(updateMock).not.toHaveBeenCalled();
  });
});

describe("createDocumentType", () => {
  it("honours the inactive choice instead of always activating", async () => {
    await expect(
      createDocumentType(
        formData({
          name: "  Authentication of Documents  ",
          description: "",
          price: "120",
          isActive: "false",
        }),
      ),
    ).resolves.toEqual({ success: true });

    expect(createMock).toHaveBeenCalledWith({
      data: {
        name: "Authentication of Documents",
        description: null,
        price: 120,
        isActive: false,
      },
    });
  });

  it("stores a whitespace-only description as empty", async () => {
    await createDocumentType(
      formData({ name: "Diploma", description: "   ", price: "200" }),
    );

    expect(createMock).toHaveBeenCalledWith({
      data: {
        name: "Diploma",
        description: null,
        price: 200,
        isActive: false,
      },
    });
  });

  it("rejects a fractional price instead of failing inside Prisma", async () => {
    await expect(
      createDocumentType(formData({ name: "Diploma", price: "150.50" })),
    ).resolves.toEqual({
      success: false,
      error: expect.stringContaining("whole pesos"),
    });

    expect(createMock).not.toHaveBeenCalled();
  });

  it("rejects a price above the cap", async () => {
    await expect(
      createDocumentType(formData({ name: "Diploma", price: "500001" })),
    ).resolves.toEqual({
      success: false,
      error: expect.stringContaining("Keep the price under ₱500,000"),
    });

    expect(createMock).not.toHaveBeenCalled();
  });

  it("rejects a blank name", async () => {
    await expect(
      createDocumentType(formData({ name: "   ", price: "150" })),
    ).resolves.toEqual({
      success: false,
      error: expect.stringContaining("Enter a name"),
    });

    expect(createMock).not.toHaveBeenCalled();
  });

  it("rejects a duplicate name regardless of case", async () => {
    findFirstMock.mockResolvedValueOnce({ id: "dt_1" });

    await expect(
      createDocumentType(formData({ name: "diploma", price: "200" })),
    ).resolves.toEqual({
      success: false,
      error: expect.stringContaining("already exists"),
    });

    expect(createMock).not.toHaveBeenCalled();
  });

  it("generalises an unexpected database failure", async () => {
    createMock.mockRejectedValueOnce(new Error("Connection pool exhausted"));

    await expect(
      createDocumentType(formData({ name: "Diploma", price: "200" })),
    ).resolves.toEqual({
      success: false,
      error: "Could not add the document type. Try again.",
    });
  });
});

describe("getDocumentTypes", () => {
  it("maps usage counts onto each row in name order", async () => {
    findManyMock.mockResolvedValueOnce([
      {
        id: "dt_1",
        name: "Diploma",
        description: null,
        price: 200,
        isActive: true,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        _count: { requestItems: 14 },
      },
    ]);

    await expect(getDocumentTypes()).resolves.toEqual([
      {
        id: "dt_1",
        name: "Diploma",
        description: null,
        price: 200,
        isActive: true,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        requestCount: 14,
      },
    ]);
    expect(findManyMock).toHaveBeenCalledWith({
      orderBy: { name: "asc" },
      include: { _count: { select: { requestItems: true } } },
    });
  });
});

describe("deleteDocumentType", () => {
  it("refuses to delete a type that filed requests depend on", async () => {
    findUniqueMock.mockResolvedValueOnce({
      name: "Transcript of Records",
      _count: { requestItems: 12 },
    });

    await expect(deleteDocumentType("dt_1")).resolves.toEqual({
      success: false,
      error: expect.stringContaining("used by 12 requests"),
    });
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("translates a foreign-key failure into a human sentence", async () => {
    findUniqueMock.mockResolvedValueOnce({
      name: "Diploma",
      _count: { requestItems: 0 },
    });

    const error = new Error("Foreign key constraint failed");
    Object.setPrototypeOf(error, Prisma.PrismaClientKnownRequestError.prototype);
    Object.assign(error, { code: "P2003" });
    deleteMock.mockRejectedValueOnce(error);

    await expect(deleteDocumentType("dt_1")).resolves.toEqual({
      success: false,
      error: expect.stringContaining("Disable it instead"),
    });
  });

  it("deletes an unused type", async () => {
    findUniqueMock.mockResolvedValueOnce({
      name: "Diploma",
      _count: { requestItems: 0 },
    });

    await expect(deleteDocumentType("dt_1")).resolves.toEqual({
      success: true,
    });
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: "dt_1" } });
  });
});

describe("toggleDocumentTypeActive", () => {
  it("writes the new state and reports success", async () => {
    await expect(toggleDocumentTypeActive("dt_1", true)).resolves.toEqual({
      success: true,
    });
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "dt_1" },
      data: { isActive: true },
    });
  });

  it("refuses an empty id", async () => {
    await expect(toggleDocumentTypeActive("", true)).resolves.toEqual({
      success: false,
      error: "Choose a document type to update.",
    });
    expect(updateMock).not.toHaveBeenCalled();
  });
});

describe("updateDocumentType", () => {
  it("allows keeping the same name while changing the fee", async () => {
    findFirstMock.mockResolvedValueOnce(null);

    await expect(
      updateDocumentType(
        formData({
          id: "dt_1",
          name: "Diploma",
          description: "Official diploma for graduates.",
          price: "250",
          isActive: "true",
        }),
      ),
    ).resolves.toEqual({ success: true });

    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "dt_1" },
      data: {
        name: "Diploma",
        description: "Official diploma for graduates.",
        price: 250,
        isActive: true,
      },
    });
  });

  it("checks uniqueness against other types only", async () => {
    await updateDocumentType(
      formData({ id: "dt_1", name: "Diploma", price: "200" }),
    );

    expect(findFirstMock).toHaveBeenCalledWith({
      where: {
        name: { equals: "Diploma", mode: "insensitive" },
        NOT: { id: "dt_1" },
      },
      select: { id: true },
    });
  });
});
