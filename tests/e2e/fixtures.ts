import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as base, expect } from '@playwright/test';
import { betterAuth } from 'better-auth';
import { testUtils } from 'better-auth/plugins';
import { Pool } from 'pg';

interface Student {
  id: string;
  email: string;
}

interface TestServer {
  connection: string;
  origin: string;
  secret: string;
}

interface Fixtures {
  server: TestServer;
  db: Pool;
  signIn: () => Promise<Student>;
  student: Student;
}

interface SavedRequest {
  id: string;
  referenceNumber: string;
  totalPrice: number;
  submitToken: string | null;
  requestStatus: string;
  paymentId: string | null;
  paymentStatus: string | null;
  channel: string | null;
  amount: number | null;
  cashConfirmed: boolean | null;
  currentAttemptId: string | null;
  documents: string[];
}

function testFile(name: string) {
  const root = process.env.OCC_E2E_DIR;
  if (!root) throw new Error('The disposable browser test server is required.');
  return readFileSync(join(root, name), 'utf8');
}

export const test = base.extend<Fixtures>({
  server: async ({}, provide) => {
    const server: TestServer = JSON.parse(testFile('browser.json'));
    const socket = new URL(server.connection).searchParams.get('host');
    if (socket !== process.env.OCC_E2E_DIR) throw new Error('Unexpected database socket');
    await provide(server);
  },
  baseURL: async ({ server }, provide) => provide(server.origin),
  db: async ({ server }, provide) => {
    const db = new Pool({ connectionString: server.connection });
    try {
      await provide(db);
    } finally {
      await db.end();
    }
  },
  signIn: async ({ context, server, db }, provide) => {
    // Only the test runner has session creation helpers. The app checks its
    // ordinary session cookie, persisted user, role and profile on every visit.
    const auth = betterAuth({
      baseURL: server.origin,
      secret: server.secret,
      database: db,
      plugins: [testUtils()],
    });
    const { test: sessions } = await auth.$context;
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === server.origin) return route.continue();
      if (url.origin === 'https://checkout.example.test') {
        return route.fulfill({ contentType: 'text/html', body: '<h1>Test checkout</h1>' });
      }
      return route.abort();
    });
    await provide(async () => {
      const id = randomUUID();
      const email = `${id}@example.test`;
      await db.query(
        `INSERT INTO "user" (id, name, email, "emailVerified", role, "updatedAt")
         VALUES ($1, 'Test Student', $2, true, 'user', NOW())`,
        [id, email],
      );
      await db.query(
        `INSERT INTO "studentProfile"
           (id, "userId", "fullName", gender, "birthDate", "phoneNumber", "studentNumber",
            course, "yearLevel", "isProfileComplete", "updatedAt")
         VALUES ($1, $1, 'Test Student', 'X', '2000-01-01', '0', $1, 'Test', '1', true, NOW())`,
        [id],
      );
      await context.clearCookies();
      await context.addCookies(await sessions.getCookies({ userId: id }));
      return { id, email };
    });
  },
  student: async ({ signIn }, provide) => provide(await signIn()),
});

export async function savedRequests(db: Pool, student: Student) {
  const { rows } = await db.query<SavedRequest>(
    `SELECT r.id, r."referenceNumber", r."totalPrice", r."submitToken", r.status AS "requestStatus",
            p.id AS "paymentId", p.status AS "paymentStatus", p.channel, p.amount,
            p."cashConfirmed", p."currentAttemptId",
            ARRAY(SELECT i."documentTypeId" FROM "documentRequestItem" i
                  WHERE i."documentRequestId" = r.id ORDER BY i."documentTypeId") AS documents
     FROM "documentRequest" r LEFT JOIN payment p ON p."documentRequestId" = r.id
     WHERE r."userId" = $1`,
    [student.id],
  );
  return rows;
}

export function receipts(student: Student) {
  return testFile('receipts.jsonl')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter(({ to }) => [to].flat().includes(student.email))
    .map(({ subject }) => subject);
}

export { expect };
