import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { summarizeDocuments } from "@/lib/request-documents";
import { RequestsList } from "./RequestsList";

export default async function RequestsPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/auth/sign-in");
  }

  if (session.user.role === "admin") {
    redirect("/admin");
  }

  const requests = await prisma.documentRequest.findMany({
    where: { userId: session.user.id },
    include: {
      items: {
        select: { documentType: { select: { name: true } } },
        orderBy: { documentType: { name: "asc" } },
      },
      payment: {
        select: { id: true, status: true, method: true, channel: true },
      },
      appointment: {
        select: { id: true, date: true, timeSlot: true, status: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <RequestsList
      requests={requests.map((request) => ({
        id: request.id,
        referenceNumber: request.referenceNumber,
        documentSummary: summarizeDocuments(
          request.items.map((item) => item.documentType.name),
        ),
        totalPrice: request.totalPrice,
        declineReason: request.declineReason,
        status: request.status,
        createdAt: request.createdAt,
        payment: request.payment,
        appointment: request.appointment,
      }))}
    />
  );
}
