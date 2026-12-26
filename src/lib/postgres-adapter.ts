import { PrismaPg } from "@prisma/adapter-pg";

type Adapter = Awaited<ReturnType<PrismaPg["connect"]>>;
type Transaction = Awaited<ReturnType<Adapter["startTransaction"]>>;

// Prisma can dispatch sibling relation reads concurrently even within a
// single findMany. pg requires one statement at a time on a checked-out client.
export function serializeTransaction(tx: Transaction): Transaction {
  let tail = Promise.resolve();
  function enqueue<T>(run: () => Promise<T>) {
    const result = tail.then(run);
    // Propagate the original error to Prisma, but allow rollback to run.
    tail = result.then(() => undefined, () => undefined);
    return result;
  }

  const query = tx.queryRaw.bind(tx);
  const execute = tx.executeRaw.bind(tx);
  const commit = tx.commit.bind(tx);
  const rollback = tx.rollback.bind(tx);
  tx.queryRaw = (sql) => enqueue(() => query(sql));
  tx.executeRaw = (sql) => enqueue(() => execute(sql));
  tx.commit = () => enqueue(commit);
  tx.rollback = () => enqueue(rollback);
  return tx;
}

export class PostgresAdapter extends PrismaPg {
  override async connect() {
    const adapter = await super.connect();
    const start = adapter.startTransaction.bind(adapter);
    adapter.startTransaction = async (level) => serializeTransaction(await start(level));
    return adapter;
  }
}
