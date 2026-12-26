import { expect, it, vi } from "vitest";
import { serializeTransaction } from "./postgres-adapter";

function transaction(): Parameters<typeof serializeTransaction>[0] {
  return {
    provider: "postgres",
    adapterName: "test",
    options: { usePhantomQuery: false },
    queryRaw: vi.fn(),
    executeRaw: vi.fn(),
    commit: vi.fn(),
    rollback: vi.fn(),
  };
}

const sql = { sql: "SELECT 1", args: [], argTypes: [] };

it("orders statements and release per connection while other transactions run", async () => {
  const second = serializeTransaction(transaction());
  const events: string[] = [];
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => { finish = resolve; });
  const tx = serializeTransaction({
    ...transaction(),
    queryRaw: async () => {
      events.push("read");
      await pending;
      return { columnNames: [], columnTypes: [], rows: [] };
    },
    executeRaw: async () => { events.push("write"); return 1; },
    commit: async () => { events.push("release"); },
  });
  const work = Promise.all([tx.queryRaw(sql), tx.executeRaw(sql), tx.commit()]);
  await second.executeRaw(sql);
  expect(events).toEqual(["read"]);
  finish();
  await work;
  expect(events).toEqual(["read", "write", "release"]);
});

it("preserves errors and still allows rollback", async () => {
  const error = new Error("query failed");
  const rollback = vi.fn();
  const tx = serializeTransaction({
    ...transaction(),
    executeRaw: async () => { throw error; },
    rollback,
  });
  await expect(tx.executeRaw(sql)).rejects.toBe(error);
  await tx.rollback();
  expect(rollback).toHaveBeenCalledOnce();
});
