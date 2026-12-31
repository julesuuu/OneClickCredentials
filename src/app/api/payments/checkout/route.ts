import { startOnlinePayment } from "@/app/(student)/dashboard/payments/actions";
import { isAuthError } from "@/lib/auth-guards";
import { paymentErrorLabel } from "@/lib/payment-error";
import { isXenditChannel } from "@/lib/xendit";

export async function POST(request: Request) {
  const base = process.env.NEXT_PUBLIC_BASE_URL;
  if (!base || request.headers.get("origin") !== new URL(base).origin) {
    return new Response("Invalid checkout origin.", { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const paymentId = form?.get("paymentId");
  const requestId = form?.get("requestId");
  const channel = form?.get("channel");
  const resumeAttemptId = form?.get("resumeAttemptId") ?? undefined;
  // Pre-revision forms can only act on the original request.
  const revision = form?.get("revision") ?? "0";
  if (
    typeof revision !== "string" ||
    !/^\d+$/.test(revision) ||
    typeof paymentId !== "string" ||
    !paymentId ||
    typeof requestId !== "string" ||
    !/^[\w-]+$/.test(requestId) ||
    (resumeAttemptId !== undefined &&
      (typeof resumeAttemptId !== "string" || !resumeAttemptId || resumeAttemptId.length > 128)) ||
    typeof channel !== "string" ||
    !isXenditChannel(channel)
  ) {
    return new Response("Invalid checkout details.", { status: 400 });
  }

  const wantsJson = request.headers.get("accept") === "application/json";
  try {
    const { checkoutUrl } = await startOnlinePayment(
      paymentId,
      channel,
      requestId,
      Number(revision),
      resumeAttemptId,
    );
    if (wantsJson) {
      return Response.json(
        { checkoutUrl },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    // Native form fallback. Never forward the form to Xendit.
    return Response.redirect(checkoutUrl, 303);
  } catch (error) {
    if (isAuthError(error)) {
      if (wantsJson) return new Response(null, { status: 401 });
      return Response.redirect(new URL("/auth/sign-in", base), 303);
    }
    console.error("Could not open Xendit checkout", paymentErrorLabel(error));
    if (wantsJson) return new Response(null, { status: 503 });
    const back = new URL(`/dashboard/requests/${requestId}`, base);
    back.search = "?step=payment&checkout=failed";
    return Response.redirect(back, 303);
  }
}
