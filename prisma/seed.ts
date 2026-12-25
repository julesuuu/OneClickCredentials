import { hashPassword } from "better-auth/crypto";
import dotenv from "dotenv";
import prisma from "../src/lib/prisma";

dotenv.config({ path: ".env.local" });

const DEMO_PASSWORD = "password123";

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

const demoSuperadmin = {
  name: "Super Admin",
  email: "superadmin@oneclick.edu",
};

const documentTypes = [
  {
    name: "Transcript of Records (TOR)",
    description: "Official academic record",
    price: 500,
    isActive: true,
  },
  {
    name: "Certificate of Grades",
    description: "Grade summary",
    price: 150,
    isActive: true,
  },
  {
    name: "Certificate of Enrollment",
    description: "Current enrollment proof",
    price: 200,
    isActive: true,
  },
  {
    name: "Diploma",
    description: "Graduation certificate",
    price: 300,
    isActive: true,
  },
  {
    name: "Certificate of Good Moral Character",
    description: "Character certification",
    price: 100,
    isActive: true,
  },
  {
    name: "Honorable Dismissal",
    description: "Transfer credential",
    price: 250,
    isActive: true,
  },
];

async function upsertCredentialUser(input: {
  name: string;
  email: string;
  role: "admin" | "user" | "superadmin";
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

async function upsertDocumentTypes(): Promise<void> {
  for (const type of documentTypes) {
    const existing = await prisma.documentType.findFirst({
      where: { name: type.name },
      select: { id: true },
    });

    if (existing) {
      await prisma.documentType.update({
        where: { id: existing.id },
        data: {
          description: type.description,
          isActive: type.isActive,
        },
      });
    } else {
      await prisma.documentType.create({ data: type });
    }
  }
}

async function main() {
  console.log("🌱 Starting seed...");

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  await upsertCredentialUser({
    ...demoAdmin,
    role: "admin",
    passwordHash,
  });

  await upsertCredentialUser({
    ...demoSuperadmin,
    role: "superadmin",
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

  await upsertDocumentTypes();

  console.log("🎉 Seed completed!");
  console.log("");
  console.log("Demo accounts:");
  console.log(`  Admin    ${demoAdmin.email} / ${DEMO_PASSWORD}`);
  console.log(`  Superadmin ${demoSuperadmin.email} / ${DEMO_PASSWORD}`);
  console.log(`  Student  ${demoStudent.email} / ${DEMO_PASSWORD}`);
  console.log(`  Document types ${documentTypes.length} seeded`);
}

main()
  .catch((error) => {
    console.error("❌ Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
