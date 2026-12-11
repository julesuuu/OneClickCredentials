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
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
