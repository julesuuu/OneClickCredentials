import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SUPERADMIN_BOOTSTRAP_LOCK_KEY,
  bootstrapSuperadmin,
} from "./bootstrap-superadmin";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    $transaction: mocks.transaction,
  },
}));

interface FakeTransaction {
  $queryRaw: ReturnType<typeof vi.fn>;
  user: {
    findFirst: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  session: {
    deleteMany: ReturnType<typeof vi.fn>;
  };
}

const targetUser = (overrides: Record<string, unknown> = {}) => ({
  id: "target_1",
  email: "ada@example.com",
  emailVerified: true,
  role: "admin",
  banned: false,
  banExpires: null,
  ...overrides,
});

function makeTransaction({
  existingSuperadmin = null,
  target = targetUser(),
}: {
  existingSuperadmin?: { id: string } | null;
  target?: ReturnType<typeof targetUser> | null;
} = {}): FakeTransaction {
  const tx: FakeTransaction = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    user: {
      findFirst: vi.fn().mockResolvedValue(existingSuperadmin),
      findUnique: vi.fn().mockResolvedValue(target),
      update: vi.fn().mockResolvedValue({}),
    },
    session: {
      deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
  };

  mocks.transaction.mockImplementation(
    async (callback: (tx: FakeTransaction) => Promise<unknown>) =>
      callback(tx),
  );

  return tx;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("bootstrapSuperadmin", () => {
  it.each(["", "   ", undefined])(
    "rejects an absent or blank email (%j) without opening a transaction",
    async (email) => {
      await expect(
        bootstrapSuperadmin(email as unknown as string),
      ).rejects.toThrow(/email/i);
      expect(mocks.transaction).not.toHaveBeenCalled();
    },
  );

  it("refuses when no existing account matches the normalized email", async () => {
    const tx = makeTransaction({ target: null });

    await expect(
      bootstrapSuperadmin("  ADA@Example.COM "),
    ).rejects.toThrow(/no existing account/i);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: "ada@example.com" },
      }),
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses an account whose email is not verified", async () => {
    const tx = makeTransaction({
      target: targetUser({ emailVerified: false }),
    });

    await expect(bootstrapSuperadmin("ada@example.com")).rejects.toThrow(
      /not verified/i,
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it.each([
    ["indefinite", null],
    ["future expiry", new Date(Date.now() + 60_000)],
  ])("refuses an actively banned account (%s)", async (_label, banExpires) => {
    const tx = makeTransaction({
      target: targetUser({ banned: true, banExpires }),
    });

    await expect(bootstrapSuperadmin("ada@example.com")).rejects.toThrow(
      /banned/i,
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it("promotes a verified, unbanned account and revokes its sessions in the transaction", async () => {
    const tx = makeTransaction();

    await expect(
      bootstrapSuperadmin("  Ada@Example.COM "),
    ).resolves.toBe("promoted");

    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    // The advisory lock is the first statement inside the transaction
    // callback, before any lookup or mutation.
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = tx.$queryRaw.mock.calls[0] as [
      TemplateStringsArray,
      ...unknown[],
    ];
    expect(strings.join("?")).toContain("pg_advisory_xact_lock");
    expect(values).toContain(SUPERADMIN_BOOTSTRAP_LOCK_KEY);
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.user.update.mock.invocationCallOrder[0],
    );

    expect(tx.user.findUnique).toHaveBeenCalledWith({
      where: { email: "ada@example.com" },
      select: {
        id: true,
        emailVerified: true,
        role: true,
        banned: true,
        banExpires: true,
      },
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: "target_1" },
      data: { role: "superadmin" },
    });
    expect(tx.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: "target_1" },
    });
  });

  it("allows promotion when the ban has already expired", async () => {
    const tx = makeTransaction({
      target: targetUser({
        banned: true,
        banExpires: new Date(Date.now() - 60_000),
      }),
    });

    await expect(bootstrapSuperadmin("ada@example.com")).resolves.toBe(
      "promoted",
    );
    expect(tx.user.update).toHaveBeenCalledTimes(1);
  });

  it("treats a ban expiry at the current instant as expired", async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const tx = makeTransaction({
      target: targetUser({ banned: true, banExpires: new Date(now) }),
    });

    try {
      await expect(bootstrapSuperadmin("ada@example.com")).resolves.toBe(
        "promoted",
      );
      expect(tx.user.update).toHaveBeenCalledTimes(1);
    } finally {
      clock.mockRestore();
    }
  });

  it("is idempotent for the same account when a superadmin already exists", async () => {
    const tx = makeTransaction({
      existingSuperadmin: { id: "target_1" },
      target: targetUser({ role: "superadmin" }),
    });

    await expect(bootstrapSuperadmin("ada@example.com")).resolves.toBe(
      "already-superadmin",
    );
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it("is idempotent when the target is a superadmin but findFirst returns another row", async () => {
    const tx = makeTransaction({
      existingSuperadmin: { id: "root_1" },
      target: targetUser({ role: "superadmin" }),
    });

    await expect(bootstrapSuperadmin("ada@example.com")).resolves.toBe(
      "already-superadmin",
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses a rerun for an already-superadmin account whose email is no longer verified", async () => {
    const tx = makeTransaction({
      existingSuperadmin: { id: "target_1" },
      target: targetUser({ role: "superadmin", emailVerified: false }),
    });

    await expect(bootstrapSuperadmin("ada@example.com")).rejects.toThrow(
      /not verified/i,
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it.each([
    ["indefinite", null],
    ["future expiry", new Date(Date.now() + 60_000)],
  ])(
    "refuses a rerun for an already-superadmin account that is now actively banned (%s)",
    async (_label, banExpires) => {
      const tx = makeTransaction({
        existingSuperadmin: { id: "target_1" },
        target: targetUser({
          role: "superadmin",
          banned: true,
          banExpires,
        }),
      });

      await expect(bootstrapSuperadmin("ada@example.com")).rejects.toThrow(
        /banned/i,
      );
      expect(tx.user.update).not.toHaveBeenCalled();
      expect(tx.session.deleteMany).not.toHaveBeenCalled();
    },
  );

  it("reports no such account when a superadmin exists but the target is missing", async () => {
    const tx = makeTransaction({
      existingSuperadmin: { id: "root_1" },
      target: null,
    });

    await expect(bootstrapSuperadmin("ada@example.com")).rejects.toThrow(
      /no existing account/i,
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to provision a different account when a superadmin already exists", async () => {
    const tx = makeTransaction({
      existingSuperadmin: { id: "root_1" },
      target: targetUser(),
    });

    await expect(bootstrapSuperadmin("ada@example.com")).rejects.toThrow(
      /superadmin already exists/i,
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });
});
