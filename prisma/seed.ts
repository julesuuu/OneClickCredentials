import { hashPassword } from "better-auth/crypto";
import dotenv from "dotenv";
import prisma from "../src/lib/prisma";
import {
  parseDateOnly,
  todayKeyInManila,
} from "../src/lib/appointment-rules";
import { formatRequestReference } from "../src/lib/request-reference";

dotenv.config({ path: ".env.local" });

const DEMO_PASSWORD = "password123";
const DEMO_YEAR = new Date().getFullYear();

const sampleStudents = [
  {
    name: "Juan Dela Cruz",
    email: "juan.delacruz@student.edu",
    lrn: "700000000001",
    studentNumber: "2023-00001",
    course: "BSIT",
    yearLevel: "THIRD_YEAR",
  },
  {
    name: "Maria Santos",
    email: "maria.santos@student.edu",
    lrn: "700000000002",
    studentNumber: "2023-00002",
    course: "BSHM",
    yearLevel: "SECOND_YEAR",
  },
  {
    name: "John Reyes",
    email: "john.reyes@student.edu",
    lrn: "700000000003",
    studentNumber: "2022-00001",
    course: "BSBA",
    yearLevel: "FOURTH_YEAR",
  },
  {
    name: "Ana Garcia",
    email: "ana.garcia@student.edu",
    lrn: "700000000004",
    studentNumber: "2024-00001",
    course: "BSED",
    yearLevel: "FIRST_YEAR",
  },
  {
    name: "Miguel Torres",
    email: "miguel.torres@student.edu",
    lrn: "700000000005",
    studentNumber: "2023-00003",
    course: "BSCRIM",
    yearLevel: "THIRD_YEAR",
  },
  {
    name: "Sofia Mendoza",
    email: "sofia.mendoza@student.edu",
    lrn: "700000000006",
    studentNumber: "2022-00002",
    course: "BSIT",
    yearLevel: "FOURTH_YEAR",
  },
  {
    name: "Pedro Villanueva",
    email: "pedro.villanueva@student.edu",
    lrn: "700000000007",
    studentNumber: "2024-00002",
    course: "BSHM",
    yearLevel: "FIRST_YEAR",
  },
  {
    name: "Isabella Cruz",
    email: "isabella.cruz@student.edu",
    lrn: "700000000008",
    studentNumber: "2023-00004",
    course: "BSBA",
    yearLevel: "SECOND_YEAR",
  },
];

const demoStudent = {
  name: "Demo Student",
  email: "demo.student@oneclick.edu",
  firstName: "Demo",
  middleName: "Q",
  lastName: "Student",
  nickname: "Demo",
  citizenship: "Filipino",
  civilStatus: "SINGLE",
  address: "123 Campus Road, Manila",
  phoneNumber: "09171234567",
  lrn: "900000000001",
  studentNumber: "2026-00001",
  course: "BSIT",
  yearLevel: "THIRD_YEAR",
  gender: "FEMALE",
  birthDate: new Date("2003-05-14"),
};

const demoAdmin = {
  name: "Registrar Admin",
  email: "admin@oneclick.edu",
};

const documentTypes = [
  {
    name: "Transcript of Records",
    description: "Official academic transcript for the student's completed terms.",
    price: 500,
    isActive: true,
  },
  {
    name: "Good Moral",
    description: "Certificate of good moral character issued by the registrar.",
    price: 150,
    isActive: true,
  },
  {
    name: "Certificate of Enrollment",
    description: "Proof that the student is currently enrolled for the term.",
    price: 100,
    isActive: true,
  },
  {
    name: "Diploma",
    description: "Official diploma for graduates.",
    price: 200,
    isActive: true,
  },
  {
    name: "Authentication of Documents",
    description: "Registrar authentication for a document copy.",
    price: 120,
    isActive: true,
  },
  {
    name: "Transfer Credential",
    description: "Credential for students transferring to another school.",
    price: 150,
    isActive: false,
  },
];

type DemoPaymentSpec = {
  status: "Pending" | "Paid" | "Failed" | "Cancelled";
  method: "Cash" | "Online";
  channel?: string;
  provider?: string;
  paymentMethodType?: string;
  failureReason?: string;
  paidOffsetDays?: number;
};

type DemoAppointmentSpec = {
  offsetDays: number;
  timeSlot: "AM" | "PM";
  status: "Scheduled" | "Completed" | "No-show";
  notes?: string;
};

type DemoRequestSpec = {
  key: string;
  status: "Pending" | "Processing" | "Ready" | "Completed" | "Rejected";
  documents: string[];
  payment: DemoPaymentSpec;
  appointment?: DemoAppointmentSpec;
  declineReason?: string;
  daysAgo: number;
};

const demoRequests: DemoRequestSpec[] = [
  {
    key: "pending",
    status: "Pending",
    documents: ["Transcript of Records"],
    payment: { status: "Pending", method: "Cash" },
    daysAgo: 0,
  },
  {
    key: "processing",
    status: "Processing",
    documents: ["Certificate of Enrollment"],
    payment: {
      status: "Failed",
      method: "Online",
      channel: "CARD",
      provider: "xendit",
      paymentMethodType: "CARD",
      failureReason: "Card declined by the issuer.",
    },
    daysAgo: 2,
  },
  {
    key: "ready",
    status: "Ready",
    documents: ["Diploma", "Good Moral"],
    payment: {
      status: "Paid",
      method: "Online",
      channel: "GCASH",
      provider: "xendit",
      paymentMethodType: "GCASH",
      paidOffsetDays: 0,
    },
    appointment: {
      offsetDays: 0,
      timeSlot: "AM",
      status: "Scheduled",
      notes: "Pick up at the registrar's office.",
    },
    daysAgo: 4,
  },
  {
    key: "no-show",
    status: "Ready",
    documents: ["Authentication of Documents"],
    payment: {
      status: "Paid",
      method: "Cash",
      paidOffsetDays: -1,
    },
    appointment: {
      offsetDays: -1,
      timeSlot: "PM",
      status: "No-show",
      notes: "Student did not arrive during the pickup window.",
    },
    daysAgo: 6,
  },
  {
    key: "completed",
    status: "Completed",
    documents: ["Transcript of Records"],
    payment: {
      status: "Paid",
      method: "Cash",
      paidOffsetDays: -4,
    },
    appointment: {
      offsetDays: -4,
      timeSlot: "AM",
      status: "Completed",
      notes: "Documents released to the student.",
    },
    daysAgo: 12,
  },
  {
    key: "rejected",
    status: "Rejected",
    documents: ["Certificate of Enrollment"],
    payment: { status: "Cancelled", method: "Cash" },
    declineReason:
      "The student number did not match the registrar's records. Please update your profile and submit a new request.",
    daysAgo: 8,
  },
];

function dateKeyPlus(days: number): Date {
  const date = parseDateOnly(todayKeyInManila());
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

function daysAgo(days: number, hour = 9): Date {
  const date = dateKeyPlus(-days);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

async function upsertCredentialUser(input: {
  name: string;
  email: string;
  role: "admin" | "user";
  passwordHash: string;
}) {
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: {
      name: input.name,
      role: input.role,
      emailVerified: true,
    },
    create: {
      id: crypto.randomUUID(),
      name: input.name,
      email: input.email,
      emailVerified: true,
      role: input.role,
    },
  });

  await prisma.account.upsert({
    where: { id: `credential-${user.id}` },
    update: {
      accountId: user.id,
      providerId: "credential",
      userId: user.id,
      password: input.passwordHash,
    },
    create: {
      id: `credential-${user.id}`,
      accountId: user.id,
      providerId: "credential",
      userId: user.id,
      password: input.passwordHash,
    },
  });

  return user;
}

async function upsertDocumentTypes() {
  const byName = new Map<string, { id: string; price: number }>();

  for (const type of documentTypes) {
    const existing = await prisma.documentType.findFirst({
      where: { name: type.name },
      select: { id: true, price: true },
    });

    const row = existing
      ? await prisma.documentType.update({
          where: { id: existing.id },
          data: {
            description: type.description,
            isActive: type.isActive,
          },
          select: { id: true, price: true },
        })
      : await prisma.documentType.create({
          data: type,
          select: { id: true, price: true },
        });

    byName.set(type.name, row);
  }

  return byName;
}

async function seedOpenDates() {
  const openOffsets = [0, 1, 2, 3, 5, 7, 10];
  const closedOffsets = [4];

  for (const offset of openOffsets) {
    const date = dateKeyPlus(offset);
    await prisma.appointmentDate.upsert({
      where: { date },
      update: { isOpen: true },
      create: { date, isOpen: true },
    });
  }

  for (const offset of closedOffsets) {
    const date = dateKeyPlus(offset);
    await prisma.appointmentDate.upsert({
      where: { date },
      update: { isOpen: false },
      create: { date, isOpen: false },
    });
  }
}

async function clearDemoRequests(demoUserId: string) {
  const existing = await prisma.documentRequest.findMany({
    where: { userId: demoUserId },
    select: { id: true },
  });
  const ids = existing.map((request) => request.id);

  if (ids.length === 0) return;

  await prisma.documentRequest.updateMany({
    where: { id: { in: ids } },
    data: { paymentId: null, appointmentId: null },
  });
  await prisma.payment.deleteMany({
    where: { documentRequestId: { in: ids } },
  });
  await prisma.appointment.deleteMany({
    where: { documentRequestId: { in: ids } },
  });
  await prisma.documentRequest.deleteMany({ where: { id: { in: ids } } });
}

async function nextRequestSequence(): Promise<number> {
  const latest = await prisma.documentRequest.findFirst({
    where: { referenceNumber: { startsWith: `OCC-${DEMO_YEAR}-` } },
    orderBy: { referenceNumber: "desc" },
    select: { referenceNumber: true },
  });

  if (!latest) return 1;

  const sequence = Number(latest.referenceNumber.split("-").pop());
  return Number.isFinite(sequence) ? sequence + 1 : 1;
}

async function seedDemoRequest(
  specification: DemoRequestSpec,
  sequence: number,
  demoUserId: string,
  adminUserId: string,
  adminName: string,
  documentTypeByName: Map<string, { id: string; price: number }>,
) {
  const items = specification.documents.map((name) => {
    const documentType = documentTypeByName.get(name);

    if (!documentType) {
      throw new Error(`Unknown document type in demo seed: ${name}`);
    }

    return {
      documentTypeId: documentType.id,
      unitPrice: documentType.price,
    };
  });

  const totalPrice = items.reduce((sum, item) => sum + item.unitPrice, 0);
  const createdAt = daysAgo(specification.daysAgo);
  const updatedAt = new Date(createdAt);
  updatedAt.setUTCHours(updatedAt.getUTCHours() + 3);

  const request = await prisma.documentRequest.create({
    data: {
      userId: demoUserId,
      referenceNumber: formatRequestReference(DEMO_YEAR, sequence),
      totalPrice,
      status: specification.status,
      declineReason: specification.declineReason ?? null,
      items: { create: items },
      createdAt,
      updatedAt,
    },
  });

  const paidAt =
    specification.payment.paidOffsetDays !== undefined
      ? dateKeyPlus(specification.payment.paidOffsetDays)
      : null;

  const payment = await prisma.payment.create({
    data: {
      documentRequestId: request.id,
      referenceNumber: `PAY-${DEMO_YEAR}-${String(sequence).padStart(4, "0")}`,
      amount: totalPrice,
      status: specification.payment.status,
      method: specification.payment.method,
      provider: specification.payment.provider ?? null,
      channel: specification.payment.channel ?? null,
      paymentMethodType: specification.payment.paymentMethodType ?? null,
      paidAt: specification.payment.status === "Paid" ? paidAt ?? updatedAt : null,
      failureReason: specification.payment.failureReason ?? null,
      createdAt,
      updatedAt,
    },
  });

  await prisma.documentRequest.update({
    where: { id: request.id },
    data: { paymentId: payment.id },
  });

  await prisma.paymentEvent.create({
    data: {
      paymentId: payment.id,
      type: "CREATED",
      fromStatus: null,
      toStatus: "Pending",
      amount: totalPrice,
      actorType: "Student",
      actorUserId: demoUserId,
      actorName: demoStudent.name,
      source: "request_created",
      message: "Payment created with document request.",
      createdAt,
    },
  });

  if (specification.payment.status === "Paid") {
    await prisma.paymentEvent.create({
      data: {
        paymentId: payment.id,
        type: "PAID",
        fromStatus: "Pending",
        toStatus: "Paid",
        amount: totalPrice,
        actorType:
          specification.payment.method === "Online" ? "Xendit" : "Admin",
        actorUserId:
          specification.payment.method === "Online" ? null : adminUserId,
        actorName:
          specification.payment.method === "Online" ? "Xendit" : adminName,
        source:
          specification.payment.method === "Online" ? "webhook" : "admin",
        message:
          specification.payment.method === "Online"
            ? "Payment confirmed by the payment gateway."
            : "Cash payment marked as paid by the registrar.",
        createdAt: paidAt ?? updatedAt,
      },
    });
  }

  if (specification.payment.status === "Failed") {
    await prisma.paymentEvent.create({
      data: {
        paymentId: payment.id,
        type: "FAILED",
        fromStatus: "Pending",
        toStatus: "Failed",
        amount: totalPrice,
        actorType: "Xendit",
        actorUserId: null,
        actorName: "Xendit",
        source: "webhook",
        message:
          specification.payment.failureReason ?? "Payment failed at the gateway.",
        createdAt: updatedAt,
      },
    });
  }

  if (specification.payment.status === "Cancelled") {
    await prisma.paymentEvent.create({
      data: {
        paymentId: payment.id,
        type: "CANCELLED",
        fromStatus: "Pending",
        toStatus: "Cancelled",
        amount: totalPrice,
        actorType: "Admin",
        actorUserId: adminUserId,
        actorName: adminName,
        source: "admin",
        message: "Payment cancelled because the request was rejected.",
        createdAt: updatedAt,
      },
    });
  }

  if (specification.appointment) {
    const appointment = await prisma.appointment.create({
      data: {
        documentRequestId: request.id,
        date: dateKeyPlus(specification.appointment.offsetDays),
        timeSlot: specification.appointment.timeSlot,
        status: specification.appointment.status,
        notes: specification.appointment.notes ?? null,
        createdAt,
        updatedAt,
      },
    });

    await prisma.documentRequest.update({
      where: { id: request.id },
      data: { appointmentId: appointment.id },
    });
  }

  return { request, payment };
}

async function main() {
  console.log("🌱 Starting seed...");

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const admin = await upsertCredentialUser({
    ...demoAdmin,
    role: "admin",
    passwordHash,
  });

  const demoStudentUser = await upsertCredentialUser({
    ...demoStudent,
    role: "user",
    passwordHash,
  });

  await prisma.studentProfile.upsert({
    where: { userId: demoStudentUser.id },
    update: {
      fullName: demoStudent.name,
      firstName: demoStudent.firstName,
      middleName: demoStudent.middleName,
      lastName: demoStudent.lastName,
      nickname: demoStudent.nickname,
      citizenship: demoStudent.citizenship,
      civilStatus: demoStudent.civilStatus,
      address: demoStudent.address,
      contactEmail: demoStudent.email,
      gender: demoStudent.gender,
      birthDate: demoStudent.birthDate,
      phoneNumber: demoStudent.phoneNumber,
      lrn: demoStudent.lrn,
      studentNumber: demoStudent.studentNumber,
      course: demoStudent.course,
      yearLevel: demoStudent.yearLevel,
      isProfileComplete: true,
    },
    create: {
      userId: demoStudentUser.id,
      fullName: demoStudent.name,
      firstName: demoStudent.firstName,
      middleName: demoStudent.middleName,
      lastName: demoStudent.lastName,
      nickname: demoStudent.nickname,
      citizenship: demoStudent.citizenship,
      civilStatus: demoStudent.civilStatus,
      address: demoStudent.address,
      contactEmail: demoStudent.email,
      gender: demoStudent.gender,
      birthDate: demoStudent.birthDate,
      phoneNumber: demoStudent.phoneNumber,
      lrn: demoStudent.lrn,
      studentNumber: demoStudent.studentNumber,
      course: demoStudent.course,
      yearLevel: demoStudent.yearLevel,
      isProfileComplete: true,
    },
  });

  for (const student of sampleStudents) {
    const user = await upsertCredentialUser({
      name: student.name,
      email: student.email,
      role: "user",
      passwordHash,
    });

    await prisma.studentProfile.upsert({
      where: { userId: user.id },
      update: {
        fullName: student.name,
        contactEmail: student.email,
        lrn: student.lrn,
        studentNumber: student.studentNumber,
        course: student.course,
        yearLevel: student.yearLevel,
        isProfileComplete: true,
      },
      create: {
        userId: user.id,
        fullName: student.name,
        contactEmail: student.email,
        gender: "FEMALE",
        birthDate: new Date("2000-01-01"),
        phoneNumber: "09123456789",
        lrn: student.lrn,
        studentNumber: student.studentNumber,
        course: student.course,
        yearLevel: student.yearLevel,
        isProfileComplete: true,
      },
    });

    console.log(`✅ Created/updated: ${student.name}`);
  }

  const documentTypeByName = await upsertDocumentTypes();
  await seedOpenDates();

  const demoProfile = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: demoStudentUser.id },
    select: { id: true },
  });

  await clearDemoRequests(demoStudentUser.id);
  await prisma.notification.deleteMany({
    where: { studentProfileId: demoProfile.id },
  });

  let sequence = await nextRequestSequence();
  const seeded = new Map<
    string,
    Awaited<ReturnType<typeof seedDemoRequest>>
  >();

  for (const specification of demoRequests) {
    const result = await seedDemoRequest(
      specification,
      sequence,
      demoStudentUser.id,
      admin.id,
      admin.name,
      documentTypeByName,
    );
    seeded.set(specification.key, result);
    sequence += 1;
  }

  await prisma.requestReferenceCounter.upsert({
    where: { year: DEMO_YEAR },
    update: { lastNumber: sequence - 1 },
    create: { year: DEMO_YEAR, lastNumber: sequence - 1 },
  });

  const ready = seeded.get("ready");
  const processing = seeded.get("processing");
  const completed = seeded.get("completed");

  const notifications = [
    {
      title: "Ready for pickup",
      message:
        "Your Diploma and Good Moral are ready. Your pickup is scheduled today at AM.",
      type: "READY",
      relatedEntityType: "document_request",
      relatedEntityId: ready?.request.id,
      isRead: false,
      createdAt: daysAgo(0, 8),
    },
    {
      title: "Payment received",
      message:
        "Your GCash payment has been confirmed. You can now book your pickup.",
      type: "PAYMENT_PAID",
      relatedEntityType: "payment",
      relatedEntityId: ready?.payment.id,
      isRead: false,
      createdAt: daysAgo(0, 7),
    },
    {
      title: "Request is being processed",
      message:
        "The registrar is processing your Certificate of Enrollment request.",
      type: "PROCESSING",
      relatedEntityType: "document_request",
      relatedEntityId: processing?.request.id,
      isRead: true,
      createdAt: daysAgo(2, 10),
    },
    {
      title: "Request completed",
      message:
        "Your Transcript of Records request is complete. Thank you for using OneClickCredentials.",
      type: "COMPLETED",
      relatedEntityType: "document_request",
      relatedEntityId: completed?.request.id,
      isRead: true,
      createdAt: daysAgo(4, 15),
    },
  ].filter((notification) => notification.relatedEntityId);

  await prisma.notification.createMany({
    data: notifications.map((notification) => ({
      studentProfileId: demoProfile.id,
      title: notification.title,
      message: notification.message,
      type: notification.type,
      relatedEntityType: notification.relatedEntityType,
      relatedEntityId: notification.relatedEntityId,
      isRead: notification.isRead,
      createdAt: notification.createdAt,
    })),
  });

  console.log("🎉 Seed completed!");
  console.log("");
  console.log("Demo accounts:");
  console.log(`  Admin    ${demoAdmin.email} / ${DEMO_PASSWORD}`);
  console.log(`  Student  ${demoStudent.email} / ${DEMO_PASSWORD}`);
  console.log(`  Requests ${demoRequests.length} demo requests seeded`);
}

main()
  .catch((error) => {
    console.error("❌ Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
