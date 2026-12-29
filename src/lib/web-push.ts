import { sendNotification } from "web-push";
import { z } from "zod";
import { after } from "next/server";
import prisma from "@/lib/prisma";

export function pushConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

// Only send outbound requests to browser push services.
const provider = /^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[^\s\\#]+$/;
const subscription = z.object({
  endpoint: z.string().max(2048).regex(provider),
  keys: z.object({
    auth: z.string().regex(/^[\w-]{22}$/),
    p256dh: z.string().regex(/^B[\w-]{86}$/),
  }),
});

export function validSubscription(value: unknown): value is z.infer<typeof subscription> {
  return subscription.safeParse(value).success;
}

// Never send names, document types, reasons, amounts or references to a lock screen.
const messages = new Map(Object.entries({
  PROCESSING: "Your request is being processed.",
  READY: "Your documents are ready for pickup.",
  COMPLETED: "Your request is complete.",
  REJECTED: "Your request was rejected. Open Transactions for details.",
  CANCELLED: "Your request was cancelled.",
  PAYMENT_PAID: "Your payment was received.",
  PAYMENT_FAILED: "Your payment failed. Open Transactions for details.",
  PAYMENT_REFUNDED: "Your payment was refunded.",
  APPOINTMENT_SCHEDULED: "Your pickup appointment is booked.",
  APPOINTMENT_RESCHEDULED: "Your pickup appointment was rescheduled.",
  APPOINTMENT_NO_SHOW: "You missed your pickup appointment.",
  APPOINTMENT_CANCELLED: "Your pickup appointment was cancelled.",
  APPOINTMENT_CANCELLED_BY_ADMIN: "The registrar cancelled your pickup appointment.",
}));

type Config = NonNullable<ReturnType<typeof pushConfig>>;

interface PushDevice {
  id: string;
  endpoint: string;
  auth: string;
  p256dh: string;
}

async function sendToDevice(
  { id, endpoint, auth, p256dh }: PushDevice,
  config: Config,
  message: string,
  kind: "test" | "update",
) {
  const device = { endpoint, keys: { auth, p256dh } };
  if (!validSubscription(device)) {
    console.warn("[push]", kind, "invalid subscription");
    return { outcome: "invalid" } as const;
  }
  // Never log provider bodies, endpoints, keys, IDs or notification text.
  const providerHost = new URL(endpoint).hostname;
  try {
    const response = await sendNotification(device, message, {
      vapidDetails: config,
      TTL: kind === "test" ? 60 : 3600,
      timeout: 5000,
    });
    console.info("[push]", kind, providerHost, "accepted", response.statusCode);
    return { outcome: "accepted", status: response.statusCode } as const;
  } catch (error) {
    const status = (error as { statusCode?: unknown })?.statusCode;
    if (typeof status !== "number") {
      console.warn("[push]", kind, providerHost, "send failed before provider response");
      return { outcome: "failed" } as const;
    }
    console.warn("[push]", kind, providerHost, "rejected", status);
    if (status === 404 || status === 410) {
      await prisma.pushSubscription.deleteMany({ where: { id, auth } });
      return { outcome: "expired", status } as const;
    }
    return { outcome: "rejected", status } as const;
  }
}

export function testDevice(device: PushDevice, config: Config) {
  return sendToDevice(device, config, "Test notification from OneClickCredentials.", "test");
}

export async function deliverPush(id: string, config: Config) {
  // Use a separate read after the response: a rolled-back write has no visible row.
  const notice = await prisma.notification.findUnique({
    where: { id },
    select: { type: true, createdAt: true, studentProfile: { select: { userId: true } } },
  });
  if (!notice) {
    console.info("[push] update skipped: notification unavailable");
    return;
  }
  const devices = await prisma.pushSubscription.findMany({
    where: {
      createdAt: { lte: notice.createdAt },
      session: {
        userId: notice.studentProfile.userId,
        expiresAt: { gt: new Date() },
        impersonatedBy: null,
      },
    },
  });
  const message = messages.get(notice.type) ?? "You have a new update in Transactions.";
  if (!devices.length) console.info("[push] update skipped: no eligible devices");
  await Promise.all(devices.map((device) => sendToDevice(device, config, message, "update")));
}

export function schedulePush(notice: { id: string }) {
  const config = pushConfig();
  if (!config || !notice?.id) return;
  try {
    after(async () => {
      try {
        await deliverPush(notice.id, config);
      } catch {
        console.warn("[push] Could not load notifications or subscriptions.");
      }
    });
  } catch {
    console.warn("[push] No response lifecycle available.");
  }
}
