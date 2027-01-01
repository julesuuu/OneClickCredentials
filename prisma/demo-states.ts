import dotenv from "dotenv";
import { assertDemoTarget } from "../src/lib/database-config";
import prisma from "../src/lib/prisma";
import { manilaToday } from "../src/lib/appointment-rules";
import { formatRequestReference } from "../src/lib/request-reference";

dotenv.config({ path: ".env.local" });

// Demo data for states the base seed does not create (see todo.md audit
// backlog): Processing/Ready/Rejected requests, Failed/Refunded payments,
// UNKNOWN/STARTING/ACTIVE checkout attempts, a no-payment request, and
// Ready requests with and without pickup bookings.
//
// Idempotent: scenarios are keyed by a fixed submitToken, and each run
// resets the scenario's items, payment, attempts, events, and appointment
// to the canonical demo state. Safe to re-run after exercising the UI
// actions on these records. Requires `npm run seed` first.

const DEMO_STUDENT_EMAIL = "demo.student@oneclick.edu";
const ADMIN_EMAIL = "admin@oneclick.edu";
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

type AttemptState =
  | "STARTING"
  | "ACTIVE"
  | "UNKNOWN"
  | "INACTIVE"
  | "COMPLETED";

interface DemoEvent {
  type: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  actorType: "Student" | "Admin" | "System" | "Xendit";
  source: string;
  message?: string | null;
  offsetMinutes: number;
}

interface DemoPayment {
  method: "Cash" | "Online";
  channel: string;
  status: string;
  failureReason?: string | null;
  paidAtOffsetHours?: number;
  attempt?: {
    state: AttemptState;
    revision?: number;
    providerSessionId?: string | null;
  };
  events: DemoEvent[];
}

interface Scenario {
  key: string;
  documents: string[];
  status: string;
  declineReason?: string | null;
  daysAgo: number;
  payment?: DemoPayment;
  appointment?: { inDays: number; timeSlot: string };
}

const created = (offset = 0): DemoEvent => ({
  type: "CREATED",
  toStatus: "Pending",
  actorType: "Student",
  source: "request_created",
  message: "Payment created with document request.",
  offsetMinutes: offset,
});
const methodSelected = (channel: string, offset = 5): DemoEvent => ({
  type: "METHOD_SELECTED",
  fromStatus: "Pending",
  toStatus: "Pending",
  actorType: "Student",
  source: "student_flow",
  message: `Selected ${channel}.`,
  offsetMinutes: offset,
});
const checkoutStarted = (offset = 20): DemoEvent => ({
  type: "CHECKOUT_STARTED",
  fromStatus: "Pending",
  toStatus: "Pending",
  actorType: "Student",
  source: "student_checkout",
  message: "Checkout creation requested.",
  offsetMinutes: offset,
});
const paid = (offset = 60): DemoEvent => ({
  type: "PAID",
  fromStatus: "Pending",
  toStatus: "Paid",
  actorType: "Xendit",
  source: "webhook",
  message: "Payment confirmed.",
  offsetMinutes: offset,
});
const cashPaid = (offset = 180): DemoEvent => ({
  type: "PAID",
  fromStatus: "Pending",
  toStatus: "Paid",
  actorType: "Admin",
  source: "admin",
  message: "Cash payment confirmed.",
  offsetMinutes: offset,
});

export const DEMO_STATE_SCENARIOS: Scenario[] = [
  {
    key: "processing-paid",
    documents: ["Certificate of Enrollment"],
    status: "Processing",
    daysAgo: 3,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Paid",
      paidAtOffsetHours: 71,
      attempt: {
        state: "COMPLETED",
        providerSessionId: "demo-session-processing-paid",
      },
      events: [created(), methodSelected("GCASH"), checkoutStarted(), paid()],
    },
  },
  {
    key: "processing-unpaid",
    documents: ["Diploma"],
    status: "Processing",
    daysAgo: 2,
    payment: {
      method: "Cash",
      channel: "CASH",
      status: "Pending",
      events: [created(), methodSelected("Cash")],
    },
  },
  {
    key: "ready-paid",
    documents: ["Transcript of Records (TOR)"],
    status: "Ready",
    daysAgo: 4,
    appointment: { inDays: 5, timeSlot: "AM" },
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Paid",
      paidAtOffsetHours: 95,
      attempt: {
        state: "COMPLETED",
        providerSessionId: "demo-session-ready-paid",
      },
      events: [created(), methodSelected("GCASH"), checkoutStarted(), paid()],
    },
  },
  {
    key: "ready-unpaid",
    documents: ["Certificate of Grades"],
    status: "Ready",
    daysAgo: 1,
    appointment: { inDays: 3, timeSlot: "PM" },
    payment: {
      method: "Cash",
      channel: "CASH",
      status: "Pending",
      events: [created(), methodSelected("Cash")],
    },
  },
  {
    key: "ready-unbooked",
    documents: ["Diploma"],
    status: "Ready",
    daysAgo: 2,
    payment: {
      method: "Cash",
      channel: "CASH",
      status: "Paid",
      paidAtOffsetHours: 40,
      events: [created(), methodSelected("Cash"), cashPaid()],
    },
  },
  {
    key: "rejected",
    documents: ["Certificate of Good Moral Character"],
    status: "Rejected",
    declineReason:
      "Incomplete clearance — missing Form 137. Please secure your copy from the registrar and resubmit.",
    daysAgo: 5,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Cancelled",
      attempt: {
        state: "INACTIVE",
        providerSessionId: "demo-session-rejected",
      },
      events: [
        created(),
        methodSelected("GCASH"),
        checkoutStarted(),
        {
          type: "CHECKOUT_INACTIVE",
          fromStatus: "Pending",
          toStatus: "Pending",
          actorType: "System",
          source: "system",
          message: "Checkout ended without payment.",
          offsetMinutes: 120,
        },
        {
          type: "CANCELLED",
          fromStatus: "Pending",
          toStatus: "Cancelled",
          actorType: "Admin",
          source: "admin",
          message: "Payment cancelled when the request was rejected.",
          offsetMinutes: 180,
        },
      ],
    },
  },
  {
    key: "failed-payment",
    documents: ["Honorable Dismissal"],
    status: "Pending",
    daysAgo: 1,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Failed",
      failureReason:
        "GCash payment failed: insufficient balance. Please try another payment method.",
      attempt: {
        state: "INACTIVE",
        providerSessionId: "demo-session-failed",
      },
      events: [
        created(),
        methodSelected("GCASH"),
        checkoutStarted(),
        {
          type: "FAILED",
          fromStatus: "Pending",
          toStatus: "Failed",
          actorType: "Xendit",
          source: "webhook",
          message: "Payment failed at the provider.",
          offsetMinutes: 45,
        },
      ],
    },
  },
  {
    key: "refunded-payment",
    documents: ["Certificate of Enrollment", "Certificate of Grades"],
    status: "Processing",
    daysAgo: 6,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Refunded",
      paidAtOffsetHours: 143,
      attempt: {
        state: "COMPLETED",
        providerSessionId: "demo-session-refunded",
      },
      events: [
        created(),
        methodSelected("GCASH"),
        checkoutStarted(),
        paid(60),
        {
          type: "REFUNDED",
          fromStatus: "Paid",
          toStatus: "Refunded",
          actorType: "Admin",
          source: "admin",
          message: "Payment refunded at the provider and recorded here.",
          offsetMinutes: 60 * 26,
        },
      ],
    },
  },
  {
    key: "unknown-attempt",
    documents: ["Diploma"],
    status: "Pending",
    daysAgo: 0,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Pending",
      attempt: { state: "UNKNOWN", revision: 1, providerSessionId: null },
      events: [
        created(),
        methodSelected("GCASH"),
        checkoutStarted(),
        {
          type: "CHECKOUT_UNKNOWN",
          fromStatus: "Pending",
          toStatus: "Pending",
          actorType: "System",
          source: "student_checkout",
          message: "Checkout creation outcome is unknown.",
          offsetMinutes: 30,
        },
      ],
    },
  },
  {
    key: "starting-attempt",
    documents: ["Certificate of Good Moral Character"],
    status: "Pending",
    daysAgo: 0,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Pending",
      attempt: { state: "STARTING", providerSessionId: null },
      events: [created(), methodSelected("GCASH"), checkoutStarted(10)],
    },
  },
  {
    key: "active-attempt",
    documents: ["Transcript of Records (TOR)"],
    status: "Pending",
    daysAgo: 0,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Pending",
      attempt: {
        state: "ACTIVE",
        providerSessionId: "demo-session-active-checkout",
      },
      events: [created(), methodSelected("GCASH"), checkoutStarted(15)],
    },
  },
  {
    key: "expired-attempt",
    documents: ["Certificate of Grades"],
    status: "Pending",
    daysAgo: 1,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Pending",
      attempt: {
        state: "INACTIVE",
        providerSessionId: "demo-session-expired",
      },
      events: [
        created(),
        methodSelected("GCASH"),
        checkoutStarted(),
        {
          type: "CHECKOUT_INACTIVE",
          fromStatus: "Pending",
          toStatus: "Pending",
          actorType: "System",
          source: "system",
          message: "Checkout ended without payment.",
          offsetMinutes: 90,
        },
      ],
    },
  },
  {
    key: "expired-payment",
    documents: ["Certificate of Grades"],
    status: "Pending",
    daysAgo: 2,
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Failed",
      // Exact string the payment success page keys its "expired" view on.
      failureReason: "Checkout session expired",
      attempt: {
        state: "INACTIVE",
        providerSessionId: "demo-session-expired-payment",
      },
      events: [
        created(),
        methodSelected("GCASH"),
        checkoutStarted(),
        {
          type: "FAILED",
          fromStatus: "Pending",
          toStatus: "Failed",
          actorType: "System",
          source: "system",
          message: "Checkout session expired.",
          offsetMinutes: 45,
        },
      ],
    },
  },
  {
    key: "no-payment",
    documents: ["Honorable Dismissal"],
    status: "Pending",
    daysAgo: 1,
  },
  {
    key: "queue-not-ready-today",
    documents: ["Transcript of Records (TOR)", "Certificate of Enrollment"],
    status: "Processing",
    daysAgo: 2,
    appointment: { inDays: 0, timeSlot: "AM" },
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Paid",
      paidAtOffsetHours: 1,
      events: [created(), methodSelected("GCASH"), checkoutStarted(), paid()],
    },
  },
  {
    key: "queue-cash-due-today",
    documents: ["Certificate of Grades"],
    status: "Ready",
    daysAgo: 2,
    appointment: { inDays: 0, timeSlot: "PM" },
    payment: {
      method: "Cash",
      channel: "CASH",
      status: "Pending",
      events: [created(), methodSelected("Cash")],
    },
  },
  {
    key: "queue-ready-paid-today",
    documents: ["Diploma"],
    status: "Ready",
    daysAgo: 2,
    appointment: { inDays: 0, timeSlot: "PM" },
    payment: {
      method: "Online",
      channel: "GCASH",
      status: "Paid",
      paidAtOffsetHours: 1,
      events: [created(), methodSelected("GCASH"), checkoutStarted(), paid()],
    },
  },
  {
    key: "queue-unresolved-pickup",
    documents: ["Certificate of Good Moral Character"],
    status: "Ready",
    daysAgo: 3,
    appointment: { inDays: -1, timeSlot: "PM" },
    payment: {
      method: "Cash",
      channel: "CASH",
      status: "Pending",
      events: [created(), methodSelected("Cash")],
    },
  },
];

async function nextReference(): Promise<string> {
  const year = new Date().getFullYear();
  const [counter] = await prisma.$queryRaw<{ lastNumber: number }[]>`
    INSERT INTO "requestReferenceCounter" ("year", "lastNumber")
    VALUES (${year}, 1)
    ON CONFLICT ("year") DO UPDATE
    SET "lastNumber" = "requestReferenceCounter"."lastNumber" + 1
    RETURNING "lastNumber"
  `;
  return formatRequestReference(year, counter.lastNumber);
}

async function main() {
  assertDemoTarget();
  const student = await prisma.user.findUnique({
    where: { email: DEMO_STUDENT_EMAIL },
    include: { studentProfile: { select: { fullName: true } } },
  });
  if (!student) {
    throw new Error(
      `Demo student ${DEMO_STUDENT_EMAIL} not found. Run \`npm run seed\` first.`,
    );
  }
  const admin = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
    select: { id: true, name: true, email: true },
  });
  const actorName =
    student.studentProfile?.fullName ?? student.name ?? "Demo Student";
  const now = Date.now();
  const today = manilaToday(new Date(now));

  for (const scenario of DEMO_STATE_SCENARIOS) {
    const token = `demo-states:${scenario.key}`;
    const types = await prisma.documentType.findMany({
      where: { name: { in: scenario.documents } },
    });
    if (types.length !== scenario.documents.length) {
      throw new Error(
        `Missing document types for ${scenario.key}: ${scenario.documents.join(", ")}`,
      );
    }
    const totalPrice = types.reduce((sum, t) => sum + t.price, 0);
    const createdAt = new Date(now - scenario.daysAgo * DAY - 2 * HOUR);

    let request = await prisma.documentRequest.findUnique({
      where: { submitToken: token },
    });
    if (!request) {
      request = await prisma.documentRequest.create({
        data: {
          userId: student.id,
          referenceNumber: await nextReference(),
          totalPrice,
          status: scenario.status,
          declineReason: scenario.declineReason ?? null,
          submitToken: token,
          createdAt,
          updatedAt: createdAt,
        },
      });
    }

    await prisma.documentRequest.update({
      where: { id: request.id },
      data: {
        status: scenario.status,
        declineReason: scenario.declineReason ?? null,
        totalPrice,
        createdAt,
        updatedAt: createdAt,
      },
    });
    await prisma.documentRequestItem.deleteMany({
      where: { documentRequestId: request.id },
    });
    await prisma.documentRequestItem.createMany({
      data: types.map((t) => ({
        documentRequestId: request.id,
        documentTypeId: t.id,
        unitPrice: t.price,
      })),
    });

    // Appointment (upsert resets any UI changes).
    await prisma.appointment.deleteMany({
      where: { documentRequestId: request.id },
    });
    if (scenario.appointment) {
      await prisma.appointment.create({
        data: {
          documentRequestId: request.id,
          date: new Date(today.getTime() + scenario.appointment.inDays * DAY),
          timeSlot: scenario.appointment.timeSlot,
          status: "Scheduled",
        },
      });
    }

    // Payment, attempts, and events.
    const existingPayment = await prisma.payment.findUnique({
      where: { documentRequestId: request.id },
    });
    if (!scenario.payment) {
      if (existingPayment) {
        await prisma.payment.update({
          where: { id: existingPayment.id },
          data: { currentAttemptId: null },
        });
        await prisma.payment.delete({ where: { id: existingPayment.id } });
      }
    } else {
      const spec = scenario.payment;
      const paidAt = spec.paidAtOffsetHours
        ? new Date(createdAt.getTime() + spec.paidAtOffsetHours * HOUR)
        : null;
      const paymentData = {
        method: spec.method,
        channel: spec.channel,
        status: spec.status,
        cashConfirmed: spec.method === "Cash",
        failureReason: spec.failureReason ?? null,
        paidAt,
        provider: spec.method === "Online" ? "xendit" : null,
        providerCheckoutId:
          spec.attempt?.providerSessionId ?? null,
        providerPaymentId: spec.attempt?.providerSessionId
          ? `demo-pay-${scenario.key}`
          : null,
        paymentMethodType: spec.method === "Online" ? spec.channel : null,
        createdAt,
        updatedAt: paidAt ?? createdAt,
      };
      const payment = existingPayment
        ? await prisma.payment.update({
            where: { id: existingPayment.id },
            data: { ...paymentData, currentAttemptId: null },
          })
        : await prisma.payment.create({
            data: {
              documentRequestId: request.id,
              amount: totalPrice,
              ...paymentData,
            },
          });
      if (!existingPayment) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: { referenceNumber: payment.id, amount: totalPrice },
        });
      }

      await prisma.checkoutAttempt.deleteMany({
        where: { paymentId: payment.id },
      });
      let attemptId: string | null = null;
      if (spec.attempt) {
        const attempt = await prisma.checkoutAttempt.create({
          data: {
            paymentId: payment.id,
            revision: spec.attempt.revision ?? 0,
            channel: spec.channel,
            amount: totalPrice,
            state: spec.attempt.state,
            providerSessionId: spec.attempt.providerSessionId ?? null,
            createdAt: new Date(createdAt.getTime() + 10 * 60 * 1000),
          },
        });
        attemptId = attempt.id;
        await prisma.payment.update({
          where: { id: payment.id },
          data: { currentAttemptId: attemptId },
        });
      }

      await prisma.paymentEvent.deleteMany({
        where: { paymentId: payment.id },
      });
      await prisma.paymentEvent.createMany({
        data: spec.events.map((e) => ({
          paymentId: payment.id,
          type: e.type,
          fromStatus: e.fromStatus ?? null,
          toStatus: e.toStatus ?? null,
          amount: totalPrice,
          actorType: e.actorType,
          actorUserId:
            e.actorType === "Admin"
              ? (admin?.id ?? null)
              : e.actorType === "Student"
                ? student.id
                : null,
          actorName:
            e.actorType === "Admin"
              ? (admin?.name ?? admin?.email ?? "Registrar Admin")
              : e.actorType === "Student"
                ? actorName
                : e.actorType,
          source: e.source,
          message: e.message ?? null,
          metadata: {
            channel: spec.channel,
            attemptId,
            revision: spec.attempt?.revision ?? 0,
          },
          createdAt: new Date(createdAt.getTime() + e.offsetMinutes * 60 * 1000),
        })),
      });
    }

    console.log(
      `✅ ${scenario.key}: ${request.referenceNumber} (${scenario.status}${scenario.payment ? `, payment ${scenario.payment.status}` : ", no payment"})`,
    );
  }

  const [reqByStatus, payByStatus, attempts] = await Promise.all([
    prisma.documentRequest.groupBy({ by: ["status"], _count: true }),
    prisma.payment.groupBy({ by: ["status"], _count: true }),
    prisma.checkoutAttempt.groupBy({ by: ["state"], _count: true }),
  ]);
  console.log(
    "Requests:",
    reqByStatus.map((r) => `${r.status}=${r._count}`).join(", "),
  );
  console.log(
    "Payments:",
    payByStatus.map((r) => `${r.status}=${r._count}`).join(", "),
  );
  console.log(
    "Attempts:",
    attempts.map((r) => `${r.state}=${r._count}`).join(", "),
  );
}

main()
  .catch((error) => {
    console.error("❌ Demo-states error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
