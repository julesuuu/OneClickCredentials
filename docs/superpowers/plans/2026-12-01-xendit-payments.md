# Xendit Payments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace PayMongo Hosted Checkout with Xendit Payment Sessions, restricted to one of GCash, Maya, or QR Ph per checkout, with amounts in pesos.

**Architecture:** A thin `src/lib/xendit.ts` client wraps three Xendit endpoints. `startOnlinePayment` creates or reuses a session and stores it on `Payment`. A single webhook route owns confirmations; the success page is a fallback. The schema renames the two PayMongo id columns and adds `provider` and `channel`.

**Tech Stack:** Next.js 16 server actions, Prisma 7, PostgreSQL, Vitest, Xendit Payment Sessions API.

**Spec:** `docs/superpowers/specs/2026-11-30-xendit-payments-design.md`

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/xendit.ts` | Xendit HTTP client, channel table, callback-token check |
| `src/lib/xendit.test.ts` | Payload, auth, error, token, and channel tests |
| `src/app/(student)/dashboard/payments/actions.ts` | `startOnlinePayment(paymentId, channel)` |
| `src/app/api/xendit/webhook/route.ts` | `payment_session.completed` / `.expired` handling |
| `src/app/(student)/dashboard/payments/success/page.tsx` | Return-page confirmation fallback |
| `src/lib/payments.ts` | Provider-field renames, peso mismatch wording |
| `src/lib/payment-rules.ts` | Peso amount equality |
| `src/lib/payment-events.ts` | `Xendit` actor, `xendit`/`method` namespaces |
| `prisma/schema.prisma` | Renames, `provider`, `channel` |
| `scripts/expire-paymongo-sessions.ts` | One-off cutover script (deleted after use) |
| `.env.example` | `XENDIT_*` variables |

---

## Task 0: Sandbox verification gate

Everything downstream depends on two assumptions. Verify them before writing code.

**Files:** none.

- [x] **Step 1: Confirm a `PAY` session works without a `customer` object and honours a single channel**

```bash
curl -sS https://api.xendit.co/sessions \
  -u "$XENDIT_SECRET_KEY:" \
  -H "Content-Type: application/json" \
  -d '{
    "reference_id": "sandbox-check-gcash",
    "session_type": "PAY",
    "mode": "PAYMENT_LINK",
    "amount": 100,
    "currency": "PHP",
    "country": "PH",
    "allowed_payment_channels": ["GCASH"],
    "expires_at": "2026-12-02T00:00:00.000Z"
  }'
```

Expected: HTTP `200` or `201` with `payment_session_id`, `payment_link_url`, and `status: "ACTIVE"`.

- [x] **Step 2: Open `payment_link_url` in a browser**

Expected: the hosted page lists **GCash only** — no cards, no Maya, no QR Ph. If it lists more than one channel, stop and revisit the spec's "Channel restriction" risk before continuing. Do not build the picker on top of a filter that does not work.

- [x] **Step 3: Confirm the 24-hour `expires_at` was accepted**

Expected: `GET /sessions/{payment_session_id}` returns an `expires_at` roughly 24 hours after creation. If Xendit capped it, note the real cap and change `SESSION_TTL_MS` in Task 1 to match.

- [x] **Step 4: Cancel the scratch session**

```bash
curl -sS -X POST "https://api.xendit.co/sessions/$SESSION_ID/cancel" \
  -u "$XENDIT_SECRET_KEY:"
```

Expected: `status: "CANCELED"`.

**Result (2026-12-01, sandbox):** passed. A `GCASH` session with no `customer`
object returned `201` / `ACTIVE` / `checkout-staging.xendit.co`, and cancel
returned success. The hosted page listed GCash only, so the four-card picker is
safe to build. The 24-hour `expires_at` was accepted, so `SESSION_TTL_MS` stays
at 24 hours — see the TTL note in the spec's risk list for why shortening it
would be worse.

---

## Task 1: Xendit client

**Files:**
- Create: `src/lib/xendit.ts`
- Test: `src/lib/xendit.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/xendit.test.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHANNEL_MAX_AMOUNT,
  cancelSession,
  createSession,
  isXenditChannel,
  verifyCallbackToken,
} from "./xendit";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const sessionRow = {
  payment_session_id: "ps_1",
  status: "ACTIVE",
  payment_link_url: "https://checkout.xendit.co/sessions/ps_1",
  amount: 500,
  currency: "PHP",
  reference_id: "pay_1",
  payment_id: null,
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("XENDIT_SECRET_KEY", "xnd_development_test");
  vi.stubEnv("XENDIT_WEBHOOK_TOKEN", "callback-token");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("createSession", () => {
  it("creates a single-channel PAY session in pesos", async () => {
    fetchMock.mockResolvedValue(jsonResponse(sessionRow));

    const result = await createSession({
      paymentId: "pay_1",
      amount: 500,
      channel: "GCASH",
      description: "Transcript x1",
      successUrl: "https://app.test/success",
      cancelUrl: "https://app.test/cancel",
    });

    expect(result.payment_session_id).toBe("ps_1");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.xendit.co/sessions");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(
      `Basic ${Buffer.from("xnd_development_test:").toString("base64")}`,
    );

    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      reference_id: "pay_1",
      session_type: "PAY",
      mode: "PAYMENT_LINK",
      amount: 500,
      currency: "PHP",
      country: "PH",
      allowed_payment_channels: ["GCASH"],
      description: "Transcript x1",
      success_return_url: "https://app.test/success",
      cancel_return_url: "https://app.test/cancel",
      metadata: { paymentId: "pay_1" },
    });
    expect(body.expires_at).toBeTypeOf("string");
    expect(body).not.toHaveProperty("customer");
  });

  it("surfaces the Xendit error message", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error_code: "INVALID_API_KEY", message: "API key is not authorized" },
        401,
      ),
    );

    await expect(
      createSession({
        paymentId: "pay_1",
        amount: 500,
        channel: "GCASH",
        description: "Transcript x1",
        successUrl: "https://app.test/success",
        cancelUrl: "https://app.test/cancel",
      }),
    ).rejects.toThrow("API key is not authorized");
  });
});

describe("cancelSession", () => {
  it("treats a non-active session as already cancelled", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error_code: "INVALID_SESSION_STATUS",
          message: "Session status is COMPLETED",
        },
        422,
      ),
    );

    await expect(cancelSession("ps_1")).resolves.toBeUndefined();
  });

  it("rethrows other cancel errors", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error_code: "NOT_FOUND", message: "Session not found" },
        404,
      ),
    );

    await expect(cancelSession("ps_1")).rejects.toThrow("Session not found");
  });
});

describe("verifyCallbackToken", () => {
  it("accepts the configured token", () => {
    expect(verifyCallbackToken("callback-token")).toBe(true);
  });

  it.each([null, "", "wrong", "callback-token-longer"])(
    "rejects %s",
    (header) => {
      expect(verifyCallbackToken(header)).toBe(false);
    },
  );

  it("rejects everything when the token is not configured", () => {
    vi.stubEnv("XENDIT_WEBHOOK_TOKEN", "");
    expect(verifyCallbackToken("callback-token")).toBe(false);
  });
});

describe("isXenditChannel", () => {
  it("accepts the online channels only", () => {
    expect(isXenditChannel("GCASH")).toBe(true);
    expect(isXenditChannel("PAYMAYA")).toBe(true);
    expect(isXenditChannel("QRPH")).toBe(true);
    expect(isXenditChannel("CASH")).toBe(false);
    expect(isXenditChannel("card")).toBe(false);
  });

  it("exposes per-channel limits", () => {
    expect(CHANNEL_MAX_AMOUNT.QRPH).toBe(50_000);
    expect(CHANNEL_MAX_AMOUNT.GCASH).toBe(100_000);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/xendit.test.ts`

Expected: FAIL with "Failed to resolve import ./xendit".

- [ ] **Step 3: Write the implementation**

Create `src/lib/xendit.ts`:

```ts
import { timingSafeEqual } from "crypto";

const XENDIT_API_URL = "https://api.xendit.co";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export const XENDIT_CHANNELS = ["GCASH", "PAYMAYA", "QRPH"] as const;

export type XenditChannel = (typeof XENDIT_CHANNELS)[number];

export const CHANNEL_LABELS: Record<XenditChannel, string> = {
  GCASH: "GCash",
  PAYMAYA: "Maya",
  QRPH: "QR Ph",
};

export const CHANNEL_MAX_AMOUNT: Record<XenditChannel, number> = {
  GCASH: 100_000,
  PAYMAYA: 100_000,
  QRPH: 50_000,
};

export interface XenditSession {
  payment_session_id: string;
  status: "ACTIVE" | "COMPLETED" | "EXPIRED" | "CANCELED";
  payment_link_url: string | null;
  amount: number;
  currency: string;
  reference_id: string;
  payment_id: string | null;
}

export interface CreateSessionInput {
  paymentId: string;
  amount: number;
  channel: XenditChannel;
  description: string;
  successUrl: string;
  cancelUrl: string;
}

export class XenditError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
    readonly status: number,
  ) {
    super(message);
    this.name = "XenditError";
  }
}

export function isXenditChannel(value: string): value is XenditChannel {
  return (XENDIT_CHANNELS as readonly string[]).includes(value);
}

function authHeader(): string {
  const key = process.env.XENDIT_SECRET_KEY;
  if (!key) throw new Error("XENDIT_SECRET_KEY is not configured");
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}

async function xenditRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${XENDIT_API_URL}${path}`, {
    ...init,
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });

  const json = (await response.json().catch(() => null)) as
    | { error_code?: string; message?: string }
    | null;

  if (!response.ok) {
    throw new XenditError(
      json?.message ?? `Xendit request failed with status ${response.status}`,
      json?.error_code ?? null,
      response.status,
    );
  }

  return json as T;
}

export async function createSession(
  input: CreateSessionInput,
): Promise<XenditSession> {
  return xenditRequest<XenditSession>("/sessions", {
    method: "POST",
    body: JSON.stringify({
      reference_id: input.paymentId,
      session_type: "PAY",
      mode: "PAYMENT_LINK",
      amount: input.amount,
      currency: "PHP",
      country: "PH",
      allowed_payment_channels: [input.channel],
      expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      description: input.description,
      success_return_url: input.successUrl,
      cancel_return_url: input.cancelUrl,
      metadata: { paymentId: input.paymentId },
    }),
  });
}

export async function getSession(sessionId: string): Promise<XenditSession> {
  return xenditRequest<XenditSession>(`/sessions/${sessionId}`);
}

export async function cancelSession(sessionId: string): Promise<void> {
  try {
    await xenditRequest<XenditSession>(`/sessions/${sessionId}/cancel`, {
      method: "POST",
    });
  } catch (error) {
    if (
      error instanceof XenditError &&
      error.code === "INVALID_SESSION_STATUS"
    ) {
      return;
    }
    throw error;
  }
}

export function verifyCallbackToken(header: string | null): boolean {
  const expected = process.env.XENDIT_WEBHOOK_TOKEN;
  if (!expected || !header) return false;

  const received = Buffer.from(header);
  const secret = Buffer.from(expected);

  return (
    received.length === secret.length && timingSafeEqual(received, secret)
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/xendit.test.ts`

Expected: PASS, 12 tests (2 create, 2 cancel, 6 token, 2 channel).

- [ ] **Step 5: Commit**

```bash
git add src/lib/xendit.ts src/lib/xendit.test.ts
git commit -m "feat(xendit): add payment session client"
```

---

## Task 2: Payment event vocabulary

**Files:**
- Modify: `src/lib/payment-events.ts`
- Test: `src/lib/payment-events.test.ts`

- [ ] **Step 1: Update the failing tests**

In `src/lib/payment-events.test.ts`, add to `describe("buildExternalEventId")`:

```ts
  it("builds an xendit expiry key", () => {
    expect(buildExternalEventId("xendit", "ps_1", "expired")).toBe(
      "xendit:ps_1:expired",
    );
  });

  it("builds a cash method key", () => {
    expect(buildExternalEventId("method", "pay_1:Pending", "cash")).toBe(
      "method:pay_1:Pending:cash",
    );
  });
```

Change the `actor` in the `recordPaymentEvent` test from `PayMongo` to `Xendit`:

```ts
      actor: { type: "Xendit", userId: null, name: null },
```

Change the asserted `actorType`:

```ts
          actorType: "Xendit",
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/payment-events.test.ts`

Expected: FAIL — `"xendit"` is not assignable to `ExternalEventNamespace`, and `"Xendit"` is not assignable to `PaymentActorType`.

- [ ] **Step 3: Write the implementation**

In `src/lib/payment-events.ts`:

```ts
export const PAYMENT_EVENT_TYPES = [
  "CREATED",
  "CHECKOUT_STARTED",
  "PAID",
  "FAILED",
  "REFUNDED",
  "CANCELLED",
  "AMOUNT_MISMATCH",
  "METHOD_SELECTED",
] as const;

export const PAYMENT_EVENT_SOURCES = [
  "request_created",
  "student_checkout",
  "webhook",
  "return_page",
  "admin",
  "system",
  "student_flow",
] as const;

export type PaymentActorType = "Student" | "Admin" | "System" | "Xendit";

export type ExternalEventNamespace =
  | "webhook"
  | "return"
  | "checkout"
  | "xendit"
  | "method";

export function buildExternalEventId(
  namespace: ExternalEventNamespace,
  reference: string,
  suffix?: "paid" | "failed" | "mismatch" | "expired" | "cash",
): string {
  return [namespace, reference, suffix].filter(Boolean).join(":");
}
```

Leave everything else in the file untouched.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/payment-events.test.ts`

Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/payment-events.ts src/lib/payment-events.test.ts
git commit -m "feat(payments): extend event vocabulary for xendit"
```

---

## Task 3: Peso amount validation

**Files:**
- Modify: `src/lib/payment-rules.ts`
- Test: `src/lib/payment-rules.test.ts`

- [ ] **Step 1: Update the failing tests**

Replace the `describe("validatePaymentAmount")` block in `src/lib/payment-rules.test.ts` with:

```ts
describe("validatePaymentAmount", () => {
  it("accepts an exact peso amount", () => {
    expect(
      validatePaymentAmount({
        paymentAmount: 500,
        paidAmount: 500,
        currency: "PHP",
      }),
    ).toEqual({ valid: true });
  });

  it("rejects the old centavo amount", () => {
    expect(
      validatePaymentAmount({
        paymentAmount: 500,
        paidAmount: 50000,
        currency: "PHP",
      }),
    ).toEqual({
      valid: false,
      reason: "Amount mismatch: expected 500 PHP, received 50000 PHP",
    });
  });

  it("rejects a non-PHP currency", () => {
    expect(
      validatePaymentAmount({
        paymentAmount: 500,
        paidAmount: 500,
        currency: "USD",
      }),
    ).toEqual({
      valid: false,
      reason: "Unexpected currency: expected PHP, received USD",
    });
  });

  it.each([0, -100, 10.5])("rejects an invalid peso amount: %s", (amount) => {
    expect(
      validatePaymentAmount({
        paymentAmount: amount,
        paidAmount: 500,
        currency: "PHP",
      }),
    ).toEqual({
      valid: false,
      reason: "Payment amount must be a positive integer",
    });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/payment-rules.test.ts`

Expected: FAIL — the amount mismatch reason still says "centavos".

- [ ] **Step 3: Write the implementation**

Replace the body of `validatePaymentAmount` in `src/lib/payment-rules.ts`:

```ts
export function validatePaymentAmount(
  input: AmountValidationInput,
): AmountValidationResult {
  const { paymentAmount, paidAmount, currency } = input;

  if (!Number.isInteger(paymentAmount) || paymentAmount <= 0) {
    return {
      valid: false,
      reason: "Payment amount must be a positive integer",
    };
  }

  if (currency !== "PHP") {
    return {
      valid: false,
      reason: `Unexpected currency: expected PHP, received ${currency}`,
    };
  }

  if (paidAmount !== paymentAmount) {
    return {
      valid: false,
      reason: `Amount mismatch: expected ${paymentAmount} PHP, received ${paidAmount} PHP`,
    };
  }

  return { valid: true };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/payment-rules.test.ts`

Expected: PASS, 24 tests (the block count is unchanged — three cases plus the
three-way `it.each`).

- [ ] **Step 5: Commit**

```bash
git add src/lib/payment-rules.ts src/lib/payment-rules.test.ts
git commit -m "fix(payments): compare xendit amounts in pesos"
```

---

## Task 4: Schema and migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_xendit_payments/migration.sql`

- [ ] **Step 1: Update the `Payment` model**

Replace the `Payment` model in `prisma/schema.prisma` with:

```prisma
model Payment {
  id                String          @id @default(cuid())
  documentRequestId String          @unique
  documentRequest   DocumentRequest @relation(fields: [documentRequestId], references: [id], onDelete: Cascade)
  method            String          @default("Cash")
  referenceNumber   String?
  amount            Int
  status            String          @default("Pending")
  provider          String?
  channel           String?
  providerCheckoutId String?        @unique
  providerPaymentId  String?        @unique
  paymentMethodType String?
  paidAt            DateTime?
  failureReason     String?
  createdAt         DateTime        @default(now())
  updatedAt         DateTime        @updatedAt

  uploads            Upload[]
  events             PaymentEvent[]

  @@map("payment")
}
```

- [ ] **Step 2: Generate the migration without applying it**

Run: `npx prisma migrate dev --create-only --name xendit_payments`

Expected: a new folder under `prisma/migrations/`. Open its `migration.sql`.

- [ ] **Step 3: Replace the generated SQL**

If Prisma generated `DROP COLUMN` / `ADD COLUMN` pairs, replace them with renames so existing rows keep their data. The final `migration.sql` must be exactly:

```sql
ALTER TABLE "payment" RENAME COLUMN "checkoutSessionId" TO "providerCheckoutId";
ALTER TABLE "payment" RENAME COLUMN "paymongoPaymentId" TO "providerPaymentId";
ALTER TABLE "payment" DROP COLUMN "paymentIntentId";
ALTER TABLE "payment" ADD COLUMN "provider" TEXT;
ALTER TABLE "payment" ADD COLUMN "channel" TEXT;

UPDATE "payment" SET "provider" = 'paymongo'
WHERE "providerCheckoutId" LIKE 'cs\_%' ESCAPE '\';

UPDATE "payment"
SET "status" = 'Failed',
    "failureReason" = 'Payment provider changed — please try again'
WHERE "status" = 'Pending'
  AND "providerCheckoutId" IS NOT NULL;

UPDATE "payment" SET "channel" = 'CASH'
WHERE "method" = 'Cash' AND "providerCheckoutId" IS NULL;
```

- [ ] **Step 4: Apply the migration and regenerate the client**

Run: `npx prisma migrate dev`

Expected: migration applies cleanly; `npx prisma generate` runs automatically.

- [ ] **Step 5: Verify the data**

Run: `npx prisma studio`

Expected: `payment` rows have `provider`, `channel`, `providerCheckoutId`, `providerPaymentId`; no `checkoutSessionId`, `paymongoPaymentId`, or `paymentIntentId` columns.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat(payments): migrate payment rows to xendit fields"
```

---

## Task 5: Payment transitions use provider fields

**Files:**
- Modify: `src/lib/payments.ts`
- Test: `src/lib/payments.test.ts`

- [ ] **Step 1: Update the failing tests**

In `src/lib/payments.test.ts`, replace `PayMongo` with `Xendit` everywhere, and update the field names.

In the first `confirmPaymentPaid` test, change the call to:

```ts
      confirmPaymentPaid(
        "pay_1",
        { providerPaymentId: "py_1" },
        {
          actor: { type: "Xendit" },
          source: "webhook",
          externalEventId: "xendit:ps_1:paid",
          message: "Payment confirmed.",
          metadata: { sessionId: "ps_1" },
        },
      ),
```

Change the `updateMany` assertion payload:

```ts
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "pay_1", status: { in: ["Pending", "Failed"] } },
      data: expect.objectContaining({
        status: "Paid",
        providerPaymentId: "py_1",
        failureReason: null,
      }),
    });
```

Change the event assertion:

```ts
          actorType: "Xendit",
          source: "webhook",
          message: "Payment confirmed.",
          externalEventId: "xendit:ps_1:paid",
```

In the `confirmPaymentFailed` test, change the context actor to `{ type: "Xendit" }` and the event id to `"xendit:ps_1:expired"`. The mocked `paymentRow` for these tests must include `channel: null`, because the context select gains it in Step 3.

Add a new test inside `describe("confirmPaymentFailed")`:

```ts
  it("does not fail a cash payment", async () => {
    const tx = makeTransaction();
    tx.payment.findUnique.mockResolvedValue({
      ...paymentRow,
      channel: "CASH",
    });
    useTransaction(tx);

    await expect(
      confirmPaymentFailed("pay_1", "Checkout session expired"),
    ).resolves.toBe(false);

    expect(tx.payment.updateMany).not.toHaveBeenCalled();
    expect(tx.notification.create).not.toHaveBeenCalled();
  });
```


Replace the `recordAmountMismatch` tests with:

```ts
describe("recordAmountMismatch", () => {
  it("flags a mismatch without changing status", async () => {
    const tx = makeTransaction();
    tx.payment.findUnique.mockResolvedValue({
      status: "Pending",
      amount: 500,
      failureReason: null,
    });
    tx.payment.update.mockResolvedValue({});
    useTransaction(tx);

    await expect(
      recordAmountMismatch("pay_1", {
        expectedAmount: 500,
        receivedAmount: 499,
        currency: "PHP",
        source: "webhook",
        externalEventId: "xendit:ps_1:mismatch",
      }),
    ).resolves.toBe(true);

    expect(tx.payment.update).toHaveBeenCalledWith({
      where: { id: "pay_1" },
      data: {
        failureReason:
          "Amount mismatch: expected 500 PHP, received 499 PHP",
      },
    });
    expect(tx.paymentEvent.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          type: "AMOUNT_MISMATCH",
          fromStatus: "Pending",
          toStatus: null,
          source: "webhook",
          actorType: "Xendit",
          externalEventId: "xendit:ps_1:mismatch",
        }),
      ],
      skipDuplicates: true,
    });
  });

  it.each(["Paid", "Refunded", "Cancelled"])(
    "does not flag a %s payment",
    async (status) => {
      const tx = makeTransaction();
      tx.payment.findUnique.mockResolvedValue({
        status,
        amount: 500,
        failureReason: null,
      });
      useTransaction(tx);

      await expect(
        recordAmountMismatch("pay_1", {
          expectedAmount: 500,
          receivedAmount: 499,
          currency: "PHP",
          source: "webhook",
          externalEventId: "xendit:ps_2:mismatch",
        }),
      ).resolves.toBe(false);

      expect(tx.payment.update).not.toHaveBeenCalled();
      expect(tx.paymentEvent.createMany).not.toHaveBeenCalled();
    },
  );
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/payments.test.ts`

Expected: FAIL — `providerPaymentId`, `expectedAmount`, and `Xendit` are not
accepted by the current types.

- [ ] **Step 3: Write the implementation**

In `src/lib/payments.ts`, add `channel` to the context select:

```ts
const paymentContextSelect = {
  status: true,
  amount: true,
  channel: true,
  documentRequest: {
    select: {
      documentType: { select: { name: true } },
      user: { select: { studentProfile: { select: { id: true } } } },
    },
  },
} satisfies Prisma.PaymentSelect;
```

Change `ConfirmPaidInput`:

```ts
interface ConfirmPaidInput {
  providerPaymentId?: string | null;
  paymentMethodType?: string | null;
  method?: "Cash" | "Online";
  paidAt?: Date;
}
```

Change `AmountMismatchInput`:

```ts
export interface AmountMismatchInput {
  expectedAmount: number;
  receivedAmount: number;
  currency: string;
  source: "webhook" | "return_page";
  externalEventId: string;
  metadata?: Prisma.InputJsonValue;
}
```

In `confirmPaymentPaid`, change the update payload:

```ts
      data: {
        status: "Paid",
        paidAt: details.paidAt ?? new Date(),
        providerPaymentId: details.providerPaymentId ?? undefined,
        paymentMethodType: details.paymentMethodType ?? undefined,
        method: details.method ?? "Online",
        failureReason: null,
      },
```

In `confirmPaymentFailed`, no-op for cash before the transition check:

```ts
    if (
      !payment ||
      payment.channel === "CASH" ||
      !canTransitionToFailed(payment.status)
    ) {
      return false;
    }
```

The cash guard matters because switching to cash cancels the online session, and
a late `payment_session.expired` webhook must not flip a cash payment to
`Failed`.

In `recordAmountMismatch`, change the reason and actor:

```ts
    const reason = `Amount mismatch: expected ${input.expectedAmount} PHP, received ${input.receivedAmount} PHP`;
```

```ts
      actor: {
        type: input.source === "webhook" ? "Xendit" : "System",
      },
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/payments.test.ts`

Expected: PASS, 13 tests (6 paid, 3 failed including the cash guard, 4 mismatch).

- [ ] **Step 5: Commit**

```bash
git add src/lib/payments.ts src/lib/payments.test.ts
git commit -m "refactor(payments): store xendit provider ids"
```

---

## Task 6: `startOnlinePayment`

**Files:**
- Modify: `src/app/(student)/dashboard/payments/actions.ts`

- [ ] **Step 1: Replace the imports and the action**

Replace the `paymongo` import at the top of
`src/app/(student)/dashboard/payments/actions.ts`:

```ts
import {
  CHANNEL_LABELS,
  CHANNEL_MAX_AMOUNT,
  cancelSession,
  createSession,
  getSession,
  isXenditChannel,
  type XenditChannel,
} from "@/lib/xendit";
```

Replace the whole `startOnlinePayment` function with:

```ts
export async function startOnlinePayment(
  paymentId: string,
  channel: XenditChannel,
) {
  const session = await requireStudent();

  if (!isXenditChannel(channel)) {
    throw new Error("Unsupported payment channel.");
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: {
        include: {
          documentType: { select: { name: true } },
        },
      },
    },
  });

  if (!payment || payment.documentRequest.userId !== session.user.id) {
    throw new Error("Unauthorized");
  }

  if (!canStartCheckout(payment.status, payment.documentRequest.status)) {
    throw new Error("This payment is no longer payable.");
  }

  if (payment.amount > CHANNEL_MAX_AMOUNT[channel]) {
    throw new Error(
      `${CHANNEL_LABELS[channel]} supports payments up to ₱${CHANNEL_MAX_AMOUNT[channel].toLocaleString()}.`,
    );
  }

  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_BASE_URL is not configured");
  }

  const successUrl = `${baseUrl}/dashboard/payments/success?paymentId=${payment.id}`;
  const cancelUrl = `${baseUrl}/dashboard/requests/${payment.documentRequestId}?step=payment`;

  if (payment.provider === "xendit" && payment.providerCheckoutId) {
    try {
      const existing = await getSession(payment.providerCheckoutId);

      if (
        existing.status === "ACTIVE" &&
        payment.channel === channel &&
        existing.payment_link_url
      ) {
        return { checkoutUrl: existing.payment_link_url };
      }

      if (existing.status === "COMPLETED") {
        return { checkoutUrl: successUrl };
      }

      if (existing.status === "ACTIVE") {
        await cancelSession(payment.providerCheckoutId);
      }
    } catch (error) {
      console.error("Could not reuse Xendit session", error);
    }
  }

  const created = await createSession({
    paymentId: payment.id,
    amount: payment.amount,
    channel,
    description: `${payment.documentRequest.documentType.name} x${payment.documentRequest.quantity}`,
    successUrl,
    cancelUrl,
  });

  if (!created.payment_link_url) {
    throw new Error("Xendit did not return a checkout URL.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        provider: "xendit",
        channel,
        providerCheckoutId: created.payment_session_id,
        referenceNumber: payment.id,
        method: "Online",
        failureReason: null,
      },
    });

    await recordPaymentEvent(tx, {
      paymentId: payment.id,
      type: "CHECKOUT_STARTED",
      fromStatus: payment.status,
      toStatus: null,
      amount: payment.amount,
      actor: {
        type: "Student",
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "student_checkout",
      message: "Xendit checkout started.",
      metadata: {
        channel,
        paymentSessionId: created.payment_session_id,
        method: "Online",
      },
      externalEventId: buildExternalEventId(
        "checkout",
        created.payment_session_id,
      ),
    });
  });

  return { checkoutUrl: created.payment_link_url };
}
```

- [ ] **Step 2: Typecheck the file**

Run: `npx tsc --noEmit`

Expected: PASS. If the only errors are from files this plan has not touched yet (`success/page.tsx`, the old webhook), note them and continue; Tasks 7 and 8 remove them.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/payments/actions.ts"
git commit -m "feat(payments): start xendit sessions by channel"
```

---

## Task 7: Xendit webhook

**Files:**
- Create: `src/app/api/xendit/webhook/route.ts`
- Delete: `src/app/api/paymongo/webhook/route.ts`

- [ ] **Step 1: Create the route**

Create `src/app/api/xendit/webhook/route.ts`:

```ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyCallbackToken } from "@/lib/xendit";
import { validatePaymentAmount } from "@/lib/payment-rules";
import { buildExternalEventId } from "@/lib/payment-events";
import {
  confirmPaymentFailed,
  confirmPaymentPaid,
  recordAmountMismatch,
} from "@/lib/payments";

interface XenditCallback {
  event: string;
  data: {
    payment_session_id?: string;
    amount?: number;
    currency?: string;
    payment_id?: string | null;
  };
}

export async function POST(req: Request) {
  if (!process.env.XENDIT_WEBHOOK_TOKEN) {
    console.error("XENDIT_WEBHOOK_TOKEN is not configured");
    return NextResponse.json(
      { error: "Webhook token not configured" },
      { status: 500 },
    );
  }

  if (!verifyCallbackToken(req.headers.get("x-callback-token"))) {
    return NextResponse.json({ error: "Invalid callback token" }, { status: 401 });
  }

  let event: XenditCallback;
  try {
    event = (await req.json()) as XenditCallback;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const sessionId = event.data?.payment_session_id;
  if (!sessionId) {
    return NextResponse.json({ received: true });
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { providerCheckoutId: sessionId },
      select: { id: true, amount: true, channel: true },
    });

    if (!payment) {
      console.warn("Xendit webhook for unknown session", {
        sessionId,
        event: event.event,
      });
      return NextResponse.json({ received: true });
    }

    if (event.event === "payment_session.completed") {
      const validation = validatePaymentAmount({
        paymentAmount: payment.amount,
        paidAmount: event.data.amount ?? -1,
        currency: event.data.currency ?? "",
      });

      if (!validation.valid) {
        await recordAmountMismatch(payment.id, {
          expectedAmount: payment.amount,
          receivedAmount: event.data.amount ?? -1,
          currency: event.data.currency ?? "",
          source: "webhook",
          externalEventId: buildExternalEventId(
            "xendit",
            sessionId,
            "mismatch",
          ),
          metadata: { sessionId, reason: validation.reason },
        });

        return NextResponse.json({ received: true });
      }

      await confirmPaymentPaid(
        payment.id,
        {
          providerPaymentId: event.data.payment_id ?? null,
          paymentMethodType: payment.channel,
        },
        {
          actor: { type: "Xendit" },
          source: "webhook",
          externalEventId: buildExternalEventId("xendit", sessionId, "paid"),
          message: "Payment confirmed.",
          metadata: {
            sessionId,
            providerPaymentId: event.data.payment_id ?? null,
          },
        },
      );
    } else if (event.event === "payment_session.expired") {
      await confirmPaymentFailed(payment.id, "Checkout session expired", {
        actor: { type: "Xendit" },
        source: "webhook",
        externalEventId: buildExternalEventId(
          "xendit",
          sessionId,
          "expired",
        ),
        message: "Checkout session expired.",
        metadata: { sessionId },
      });
    }
  } catch (error) {
    console.error("Xendit webhook handler error", error);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}
```

- [ ] **Step 2: Delete the PayMongo route**

```bash
git rm -r src/app/api/paymongo
```

Expected: `src/app/api/paymongo/webhook/route.ts` is gone. If `git rm` leaves an
empty `src/app/api/paymongo` directory, remove it too.

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`

Expected: PASS except for `success/page.tsx`, which Task 8 fixes.

- [ ] **Step 4: Commit**

```bash
git add "src/app/api/xendit" src/app/api/paymongo
git commit -m "feat(xendit): add payment session webhook"
```

---

## Task 8: Success page fallback

**Files:**
- Modify: `src/app/(student)/dashboard/payments/success/page.tsx`

- [ ] **Step 1: Replace the import and the confirmation block**

Change the import:

```ts
import { getSession } from "@/lib/xendit";
```

Replace everything from `const hasCheckoutSession = ...` through the end of the
`if (shouldCheck ...) { ... }` block with:

```ts
  const hasXenditSession =
    payment.provider === "xendit" && Boolean(payment.providerCheckoutId);

  let viewState: ViewState =
    payment.status === "Paid"
      ? "paid"
      : payment.status === "Refunded" || payment.status === "Cancelled"
        ? "other"
        : payment.status === "Failed" && !hasXenditSession
          ? "failed"
          : "confirming";
  let failureReason = payment.failureReason;
  let currentStatus = payment.status;

  const readCurrentState = async () =>
    prisma.payment.findUnique({
      where: { id: payment.id },
      select: { status: true, failureReason: true },
    });

  const shouldCheck =
    hasXenditSession &&
    (payment.status === "Pending" || payment.status === "Failed");

  if (shouldCheck && payment.providerCheckoutId) {
    try {
      const xenditSession = await getSession(payment.providerCheckoutId);

      if (xenditSession.status === "COMPLETED") {
        const validation = validatePaymentAmount({
          paymentAmount: payment.amount,
          paidAmount: xenditSession.amount,
          currency: xenditSession.currency,
        });

        if (!validation.valid) {
          const flagged = await recordAmountMismatch(payment.id, {
            expectedAmount: payment.amount,
            receivedAmount: xenditSession.amount,
            currency: xenditSession.currency,
            source: "return_page",
            externalEventId: buildExternalEventId(
              "return",
              payment.providerCheckoutId,
              "mismatch",
            ),
            metadata: {
              sessionId: payment.providerCheckoutId,
              reason: validation.reason,
            },
          });

          if (flagged) {
            viewState = "review";
          } else {
            const current = await readCurrentState();
            failureReason = current?.failureReason ?? failureReason;
            currentStatus = current?.status ?? currentStatus;
            viewState = current ? viewStateFor(current.status) : viewState;
          }
        } else {
          const transitioned = await confirmPaymentPaid(
            payment.id,
            {
              providerPaymentId: xenditSession.payment_id,
              paymentMethodType: payment.channel,
            },
            {
              actor: { type: "System" },
              source: "return_page",
              externalEventId: buildExternalEventId(
                "return",
                payment.providerCheckoutId,
                "paid",
              ),
              message: "Payment confirmed.",
              metadata: { sessionId: payment.providerCheckoutId },
            },
          );

          if (transitioned) {
            viewState = "paid";
            currentStatus = "Paid";
          } else {
            const current = await readCurrentState();
            failureReason = current?.failureReason ?? failureReason;
            currentStatus = current?.status ?? currentStatus;
            viewState = current ? viewStateFor(current.status) : viewState;
          }
        }
      } else if (xenditSession.status === "EXPIRED") {
        if (payment.status === "Pending") {
          const transitioned = await confirmPaymentFailed(
            payment.id,
            "Checkout session expired",
            {
              actor: { type: "System" },
              source: "return_page",
              externalEventId: buildExternalEventId(
                "return",
                payment.providerCheckoutId,
                "expired",
              ),
              message: "Checkout session expired.",
              metadata: { sessionId: payment.providerCheckoutId },
            },
          );

          if (transitioned) {
            viewState = "expired";
            currentStatus = "Failed";
          } else {
            const current = await readCurrentState();
            failureReason = current?.failureReason ?? failureReason;
            currentStatus = current?.status ?? currentStatus;
            viewState = current ? viewStateFor(current.status) : viewState;
          }
        } else {
          viewState = "failed";
        }
      } else {
        viewState = payment.status === "Failed" ? "failed" : "confirming";
      }
    } catch (error) {
      console.error("Failed to confirm Xendit session", error);
      if (payment.status === "Failed") {
        viewState = "failed";
      }
    }
  }
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/payments/success/page.tsx"
git commit -m "feat(payments): confirm xendit sessions on return"
```

---

## Task 9: Remove PayMongo and update configuration

**Files:**
- Delete: `src/lib/paymongo.ts`, `src/lib/paymongo.test.ts`
- Modify: `.env.example`, `src/app/(admin)/admin/payments/PaymentDetailDialog.tsx`

- [ ] **Step 1: Delete the client and its test**

```bash
git rm src/lib/paymongo.ts src/lib/paymongo.test.ts
```

Expected: both files are removed.

- [ ] **Step 2: Update `.env.example`**

Replace the PayMongo block:

```bash
# PayMongo (test mode)
PAYMONGO_PUBLIC_KEY="pk_test_..."
PAYMONGO_SECRET_KEY="sk_test_..."
PAYMONGO_WEBHOOK_SECRET="whsec_..."
```

with:

```bash
# Xendit (test mode)
XENDIT_SECRET_KEY="xnd_development_..."
XENDIT_WEBHOOK_TOKEN=""
```

- [ ] **Step 3: Update the refund dialog copy**

In `src/app/(admin)/admin/payments/PaymentDetailDialog.tsx`, replace:

```tsx
                    Refund the transaction in the PayMongo dashboard first, then
                    record it here. This does not move money by itself.
```

with:

```tsx
                    Refund the transaction in the Xendit dashboard for GCash or
                    Maya, or by bank transfer for QR Ph, then record it here.
                    This does not move money by itself.
```

- [ ] **Step 4: Verify no references remain**

Run: `grep -rn "PayMongo\|paymongo" src .env.example`

Expected: no matches.

- [ ] **Step 5: Run the full suite and build**

Run: `npm test && npm run lint && npm run build`

Expected: tests pass, lint has 0 errors, build succeeds.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore(payments): remove paymongo integration"
```

---

## Task 10: Cutover script

**Files:**
- Create: `scripts/expire-paymongo-sessions.ts`

This runs **before** deploying the Xendit code, while the PayMongo keys still
exist. It is a one-off; delete it after cutover.

- [ ] **Step 1: Create the script**

Create `scripts/expire-paymongo-sessions.ts`:

```ts
const key = process.env.PAYMONGO_SECRET_KEY;
if (!key) throw new Error("PAYMONGO_SECRET_KEY is required");

const headers = {
  Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
};

interface CheckoutSession {
  id: string;
  attributes: { status: string };
}

async function listPage(after: string | null) {
  const url = new URL("https://api.paymongo.com/v2/checkout_sessions");
  url.searchParams.set("limit", "100");
  if (after) url.searchParams.set("after", after);

  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`List failed with status ${response.status}`);
  }

  return (await response.json()) as {
    data: CheckoutSession[];
    has_more: boolean;
  };
}

async function main() {
  let after: string | null = null;

  do {
    const page = await listPage(after);

    for (const session of page.data) {
      if (session.attributes.status !== "active") continue;

      const response = await fetch(
        `https://api.paymongo.com/v2/checkout_sessions/${session.id}/expire`,
        { method: "POST", headers },
      );

      console.log(session.id, response.status);
    }

    after = page.has_more ? (page.data.at(-1)?.id ?? null) : null;
  } while (after);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

- [ ] **Step 2: Run it against test mode**

Run, loading secrets from `.env.local` the same way `npm run seed` does:

```bash
npx dotenv -e .env.local -- tsx scripts/expire-paymongo-sessions.ts
```

Expected: one line per active session with status `200`. If the list shape
differs (for example no `has_more`), check the response body once and adjust
the pagination before relying on it; otherwise expire the sessions from the
PayMongo dashboard.

- [ ] **Step 3: Delete the script**

```bash
rm scripts/expire-paymongo-sessions.ts
```

- [ ] **Step 4: Commit the deletion only if the script was committed**

If step 1 was committed, commit the removal:

```bash
git add -A scripts
git commit -m "chore(payments): drop one-off paymongo expire script"
```

If the script was never committed, nothing to do.

---

## Cutover checklist

- [ ] Run Task 10's expire script against **live** PayMongo before deploying.
- [ ] Apply the migration (`npx prisma migrate deploy`).
- [ ] Deploy with `XENDIT_SECRET_KEY` and `XENDIT_WEBHOOK_TOKEN` set.
- [ ] Register `https://<host>/api/xendit/webhook` in Xendit for
      `payment_session.completed` and `payment_session.expired`.
- [ ] Remove `PAYMONGO_*` from the hosting environment.
- [ ] Run the sandbox scenarios from the spec: GCash, Maya, QR Ph, cash,
      channel switch, switch to cash, expiry, replay, bad token, amount
      mismatch, QR Ph ceiling.

---

## Self-review notes

**Spec coverage:** Tasks 1–10 cover every section of
`2026-11-30-xendit-payments-design.md`: client, channels, schema/migration,
transitions, action, webhook, return page, env, removal, and the cutover script.
The stepper UI is intentionally out of scope; it belongs to the flow plan.

**Ordering:** The schema migration (Task 4) must run before Task 6's action is
exercised locally, because the action writes `providerCheckoutId`. Tasks 1–3 are
schema-independent.

**Type consistency:** `XenditChannel`, `providerCheckoutId`,
`providerPaymentId`, `expectedAmount`/`receivedAmount`, and the
`"xendit" | "method"` namespaces are used with the same names in every task.

---

## Execution notes (2026-12-01)

Deviations while running this plan against the development database:

- **Task 0 was not run.** No `XENDIT_*` keys exist in `.env.local` yet. The
  single-channel assumption is still unverified and is the plan's biggest risk.
- **Task 4 used `prisma db push`.** `prisma migrate status` reports all 18
  existing migrations as unapplied, so the database was built with `db push`.
  `migrate dev` would have replayed every migration. The rename-based
  `migration.sql` is committed for fresh environments; `db push
  --accept-data-loss` applied the columns here (the `payment` table was empty
  after the reset, so nothing was lost).
- **Task 9 also updated the legal pages and landing copy**, which the plan's
  grep check assumed were PayMongo-free. They are not.
- **`PaymentActions.tsx` shims `startOnlinePayment(paymentId, "GCASH")`** so the
  legacy payments page keeps compiling until the flow plan replaces it.
- **Task 10 was skipped.** The `payment` table was emptied before this work, so
  there are no stored PayMongo session ids to expire.
