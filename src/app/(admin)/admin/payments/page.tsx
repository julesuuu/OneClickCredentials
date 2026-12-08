import { summarizeDocuments } from "@/lib/request-documents";
import { getAllPayments } from "./actions";
import { PaymentsManager } from "./PaymentsManager";

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const payments = await getAllPayments();
  const { status } = await searchParams;
  const initialFilter = Array.isArray(status) ? status[0] : status;

  return (
    <PaymentsManager
      initialFilter={initialFilter}
      payments={payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount,
        method: payment.method,
        status: payment.status,
        referenceNumber: payment.referenceNumber,
        paymentMethodType: payment.paymentMethodType,
        failureReason: payment.failureReason,
        createdAt: payment.createdAt,
        paidAt: payment.paidAt,
        documentRequest: {
          id: payment.documentRequest.id,
          referenceNumber: payment.documentRequest.referenceNumber,
          documentSummary: summarizeDocuments(
            payment.documentRequest.items.map((item) => item.documentType.name),
          ),
          totalPrice: payment.documentRequest.totalPrice,
          status: payment.documentRequest.status,
          user: {
            email: payment.documentRequest.user.email,
            studentProfile: payment.documentRequest.user.studentProfile,
          },
        },
        uploads: payment.uploads,
        events: payment.events,
      }))}
    />
  );
}
