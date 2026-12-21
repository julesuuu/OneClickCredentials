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
  attemptId: string;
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
  if (!key.startsWith("xnd_development_"))
    throw new Error("Sandbox key required");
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
    signal: AbortSignal.timeout(15000),
  });

  const json = (await response.json().catch(() => null)) as {
    error_code?: string;
    message?: string;
  } | null;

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
      reference_id: input.attemptId,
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

  return received.length === secret.length && timingSafeEqual(received, secret);
}
