/**
 * One-off backfill: copy each student profile's fullName into the linked
 * user's name so the account display matches the student record.
 * Idempotent — safe to re-run; a second run reports 0.
 *
 * Run once per environment after deploying the name-sync change:
 *   npx dotenv -e .env.local -- tsx scripts/backfill-student-user-names.ts
 */
import prisma from "../src/lib/prisma";

async function main() {
  const profiles = await prisma.studentProfile.findMany({
    select: {
      fullName: true,
      user: { select: { id: true, name: true } },
    },
  });

  let count = 0;
  for (const profile of profiles) {
    if (profile.user && profile.user.name !== profile.fullName) {
      await prisma.user.update({
        where: { id: profile.user.id },
        data: { name: profile.fullName },
      });
      count += 1;
    }
  }
  console.log(`Synced ${count} student name(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
