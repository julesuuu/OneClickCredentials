"use server";

import { requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { pushConfig, validSubscription } from "@/lib/web-push";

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
