"use server";

import { requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { pushConfig, testDevice, validSubscription } from "@/lib/web-push";

async function studentSession() {
  const { session } = await requireStudent();
  if (session.impersonatedBy) throw new Error("Push unavailable during impersonation");
  return session.id;
}

export async function pushStatus(endpoint?: string) {
  const sessionId = await studentSession();
  const config = pushConfig();
  if (!config) return null;
  const saved = typeof endpoint === "string" && endpoint.length <= 2048
    ? await prisma.pushSubscription.findFirst({
        where: { sessionId, endpoint }, select: { id: true },
      })
    : null;
  return { publicKey: config.publicKey, enabled: Boolean(saved) };
}

export async function enablePush(value: PushSubscriptionJSON) {
  const sessionId = await studentSession();
  if (!pushConfig() || !validSubscription(value)) throw new Error("Invalid subscription");
  const { endpoint, keys: { auth, p256dh } } = value;
  // Replace stale browser registrations and prevent unbounded fan-out per session.
  await prisma.$transaction([
    prisma.pushSubscription.deleteMany({
      where: { OR: [{ sessionId }, { endpoint, auth, p256dh }] },
    }),
    prisma.pushSubscription.create({ data: { endpoint, sessionId, auth, p256dh } }),
  ]);
}

export async function disablePush(endpoint: string) {
  const sessionId = await studentSession();
  if (typeof endpoint !== "string" || !endpoint || endpoint.length > 2048) {
    throw new Error("Invalid endpoint");
  }
  await prisma.pushSubscription.deleteMany({ where: { sessionId, endpoint } });
}

export async function sendTestPush(endpoint: string) {
  const sessionId = await studentSession();
  const config = pushConfig();
  if (!config) return { outcome: "unconfigured" } as const;
  if (typeof endpoint !== "string" || !endpoint || endpoint.length > 2048) {
    return { outcome: "missing" } as const;
  }
  const device = await prisma.pushSubscription.findFirst({ where: { sessionId, endpoint } });
  if (!device) return { outcome: "missing" } as const;

  // Claim the cooldown atomically across tabs and server instances.
  const key = `push-test:${sessionId}`;
  const now = BigInt(Date.now());
  const claimed = await prisma.$executeRaw`
    INSERT INTO "rateLimit" ("id", "key", "count", "lastRequest")
    VALUES (gen_random_uuid()::text, ${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET "lastRequest" = EXCLUDED."lastRequest"
    WHERE "rateLimit"."lastRequest" <= EXCLUDED."lastRequest" - 15000
  `;
  if (!claimed) return { outcome: "limited" } as const;
  return testDevice(device, config);
}
