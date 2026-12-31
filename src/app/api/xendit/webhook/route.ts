import { NextResponse } from "next/server";
import { getSession, verifyCallbackToken } from "@/lib/xendit";
import { reconcileSession } from "@/lib/checkout-attempts";
import { paymentErrorLabel } from "@/lib/payment-error";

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

  const sessionId = event?.data?.payment_session_id;
  const expected =
    event?.event === "payment_session.completed"
      ? "COMPLETED"
      : event?.event === "payment_session.expired"
        ? "EXPIRED"
        : event?.event === "payment_session.canceled"
          ? "CANCELED"
          : null;
  if (
    !expected ||
    typeof sessionId !== "string" ||
    !/^[\w-]+$/.test(sessionId)
  ) {
    return NextResponse.json({ received: true });
  }

  try {
    const session = await getSession(sessionId);
    if (
      session.payment_session_id !== sessionId ||
      (session.status !== expected && session.status !== "COMPLETED")
    ) {
      return NextResponse.json(
        { error: "Session not yet verified" },
        { status: 503 },
      );
    }
    await reconcileSession(session);
  } catch (error) {
    console.error("Xendit webhook handler error", paymentErrorLabel(error));
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}
