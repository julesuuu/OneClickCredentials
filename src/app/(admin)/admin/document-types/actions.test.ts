import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateTag } from "next/cache";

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
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth-guards", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("next/cache", () => ({
  unstable_cache: (read: unknown) => read,
  updateTag: vi.fn(),
}));

const requireAdminMock = requireAdmin as unknown as ReturnType<typeof vi.fn>;
const findManyMock = prisma.documentType
  .findMany as unknown as ReturnType<typeof vi.fn>;
const createMock = prisma.documentType
  .create as unknown as ReturnType<typeof vi.fn>;
const updateMock = prisma.documentType
  .update as unknown as ReturnType<typeof vi.fn>;
const deleteMock = prisma.documentType
  .delete as unknown as ReturnType<typeof vi.fn>;

function formDataWith(values: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockResolvedValue({
    user: { id: "admin_1", name: "Admin", email: "admin@example.com" },
  });
});

describe("document type admin actions authorization", () => {
  it("rejects every action when the caller is not an admin", async () => {
    requireAdminMock.mockRejectedValue(new Error("Forbidden"));

    await expect(getDocumentTypes()).rejects.toThrow("Forbidden");
    await expect(
      createDocumentType(formDataWith({ name: "TOR", price: "500" })),
    ).rejects.toThrow("Forbidden");
    await expect(
      updateDocumentType(
        formDataWith({ id: "dt_1", name: "TOR", price: "500" }),
      ),
    ).rejects.toThrow("Forbidden");
    await expect(deleteDocumentType("dt_1")).rejects.toThrow("Forbidden");
    await expect(toggleDocumentTypeActive("dt_1", false)).rejects.toThrow(
      "Forbidden",
    );

    expect(findManyMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("document type admin actions", () => {
  it("returns all document types for an admin", async () => {
    findManyMock.mockResolvedValue([{ id: "dt_1", name: "TOR" }]);

    await expect(getDocumentTypes()).resolves.toEqual([
      { id: "dt_1", name: "TOR" },
    ]);
    expect(findManyMock).toHaveBeenCalledWith({
      orderBy: { createdAt: "desc" },
    });
  });

  it("creates a document type with a positive price", async () => {
    createMock.mockResolvedValue({ id: "dt_1" });

    await createDocumentType(
      formDataWith({ name: "  TOR  ", description: "Transcript", price: "500" }),
    );

    expect(createMock).toHaveBeenCalledWith({
      data: { name: "TOR", description: "Transcript", price: 500, isActive: true },
    });
    expect(updateTag).toHaveBeenCalledWith("active-document-types");
  });

  it("keeps a new document inactive when the registrar selects Inactive", async () => {
    await createDocumentType(formDataWith({ name: "TOR", price: "500", isActive: "false" }));

    expect(createMock).toHaveBeenCalledWith({
      data: { name: "TOR", description: null, price: 500, isActive: false },
    });
  });

  it("rejects zero and negative prices", async () => {
    await expect(
      createDocumentType(formDataWith({ name: "TOR", price: "0" })),
    ).rejects.toThrow("positive price");
    await expect(
      createDocumentType(formDataWith({ name: "TOR", price: "-250" })),
    ).rejects.toThrow("positive price");
    await expect(
      updateDocumentType(
        formDataWith({ id: "dt_1", name: "TOR", price: "-1" }),
      ),
    ).rejects.toThrow("positive price");

    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("updates and toggles document types for an admin", async () => {
    updateMock.mockResolvedValue({ id: "dt_1" });

    await updateDocumentType(
      formDataWith({
        id: "dt_1",
        name: "TOR",
        price: "550",
        isActive: "false",
      }),
    );
    expect(updateTag).toHaveBeenCalledWith("active-document-types");
    await toggleDocumentTypeActive("dt_1", true);
    expect(updateTag).toHaveBeenNthCalledWith(2, "active-document-types");

    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "dt_1" },
      data: { name: "TOR", description: null, price: 550, isActive: false },
    });
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "dt_1" },
      data: { isActive: true },
    });
  });

  it("deletes a document type for an admin", async () => {
    deleteMock.mockResolvedValue({ id: "dt_1" });

    await expect(deleteDocumentType("dt_1")).resolves.toEqual({
      success: true,
    });
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: "dt_1" } });
    expect(updateTag).toHaveBeenCalledWith("active-document-types");
  });

  it("leaves the catalog cached when a database write fails", async () => {
    deleteMock.mockRejectedValueOnce(new Error("Document type in use"));
    await expect(deleteDocumentType("dt_1")).rejects.toThrow("Document type in use");
    expect(updateTag).not.toHaveBeenCalled();
  });
});
