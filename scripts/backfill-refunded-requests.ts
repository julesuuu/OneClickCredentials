/**
 * One-off backfill: requests stuck in a non-terminal status (e.g. "Submitted")
 * whose payment is already Refunded become Cancelled. Idempotent — safe to
 * re-run; a second run reports 0.
 *
 * Run once per environment after deploying the refund-cancels-request change:
 *   npx dotenv -e .env.local -- tsx scripts/backfill-refunded-requests.ts
 */
import prisma from "../src/lib/prisma";

async function main() {
  const result = await prisma.documentRequest.updateMany({
    where: {
      status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      payment: { is: { status: "Refunded" } },
    },
    data: { status: "Cancelled" },
  });
  console.log(`Cancelled ${result.count} refunded request(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
