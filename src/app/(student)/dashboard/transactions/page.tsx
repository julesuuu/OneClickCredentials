import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { canCancelApplication } from "@/lib/application-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import { getMyPayments } from "../payments/actions";
import { getMyAppointments } from "../appointments/actions";
import { PaymentsList } from "../payments/PaymentsList";
import { AppointmentsList } from "../appointments/AppointmentsList";
import { CancellableApplications } from "./CancellableApplications";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ canceled?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/auth/sign-in");
  if (session.user.role === "admin") redirect("/admin");

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) redirect("/dashboard/onboarding");

  const [payments, appointments, requests] = await Promise.all([
    getMyPayments(),
    getMyAppointments(),
    prisma.documentRequest.findMany({
      where: {
        userId: session.user.id,
        status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      },
      include: {
        items: { select: { documentType: { select: { name: true } } } },
        payment: { select: { status: true } },
        appointment: { select: { status: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const { canceled } = await searchParams;

  const cancellable = requests
    .filter((request) =>
      canCancelApplication({
        requestStatus: request.status,
        paymentStatus: request.payment?.status ?? null,
        appointmentStatus: request.appointment?.status ?? null,
      }),
    )
    .map((request) => ({
      id: request.id,
      referenceNumber: request.referenceNumber,
      documentSummary: summarizeDocuments(
        request.items.map((item) => item.documentType.name),
      ),
      totalPrice: request.totalPrice,
      createdAt: request.createdAt,
    }));

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="mt-1.5 text-muted-foreground">
          Manage your payments, pickups, and cancellable applications.
        </p>
      </div>

      {cancellable.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Unpaid applications</h2>
          <CancellableApplications applications={cancellable} />
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Payments</h2>
        <PaymentsList
          canceled={canceled === "1"}
          payments={payments.map((payment) => ({
            id: payment.id,
            amount: payment.amount,
            method: payment.method,
            status: payment.status,
            referenceNumber: payment.referenceNumber,
            failureReason: payment.failureReason,
            createdAt: payment.createdAt,
            paidAt: payment.paidAt,
            documentRequest: {
              id: payment.documentRequest.id,
              referenceNumber: payment.documentRequest.referenceNumber,
              documentSummary: summarizeDocuments(
                payment.documentRequest.items.map(
                  (item) => item.documentType.name,
                ),
              ),
              totalPrice: payment.documentRequest.totalPrice,
              status: payment.documentRequest.status,
            },
            uploads: payment.uploads,
          }))}
        />
      </section>

      <section>
        <AppointmentsList appointments={appointments} />
      </section>
    </div>
  );
}
