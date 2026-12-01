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
    return NextResponse.json(
      { error: "Invalid callback token" },
      { status: 401 },
    );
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
