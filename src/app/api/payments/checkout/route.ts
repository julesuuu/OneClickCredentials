import { startOnlinePayment } from "@/app/(student)/dashboard/payments/actions";
import { isAuthError } from "@/lib/auth-guards";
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
  // Pre-revision forms can only act on the original request.
  const revision = form?.get("revision") ?? "0";
  if (
    typeof revision !== "string" ||
    !/^\d+$/.test(revision) ||
    typeof paymentId !== "string" ||
    !paymentId ||
    typeof requestId !== "string" ||
    !/^[\w-]+$/.test(requestId) ||
    typeof channel !== "string" ||
    !isXenditChannel(channel)
  ) {
    return new Response("Invalid checkout details.", { status: 400 });
  }

  try {
    const { checkoutUrl } = await startOnlinePayment(
      paymentId,
      channel,
      requestId,
      Number(revision),
    );
    // Follow the hosted link with GET; never forward the form to Xendit.
    return Response.redirect(checkoutUrl, 303);
  } catch (error) {
    if (isAuthError(error)) {
      return Response.redirect(new URL("/auth/sign-in", base), 303);
    }
    console.error("Could not open Xendit checkout", error);
    const back = new URL(`/dashboard/requests/${requestId}`, base);
    back.search = "?step=payment&checkout=failed";
    return Response.redirect(back, 303);
  }
}
