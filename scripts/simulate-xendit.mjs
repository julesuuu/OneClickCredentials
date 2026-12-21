// Local fallback for Xendit's hosted test page. Never update OneClick directly.
// https://docs.xendit.co/apidocs/simulate-payment-test-mode
const [id, amount] = process.argv.slice(2);
const key = process.env.XENDIT_SECRET_KEY;
if (!key?.startsWith("xnd_development_")) {
  throw new Error("Simulation requires an Xendit development key.");
}
if (
  !/^pr-[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) ||
  !/^\d+(\.\d{1,2})?$/.test(amount) ||
  !Number.isFinite(Number(amount)) || Number(amount) <= 0
) {
  throw new Error("Expected an Xendit payment request ID (pr-…) and amount in pesos.");
}

const response = await fetch(`https://api.xendit.co/v3/payment_requests/${id}/simulate`, {
  method: "POST",
  redirect: "error",
  headers: {
    Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
    "api-version": "2024-11-11",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ amount: Number(amount) }),
});
const result = await response.json().catch(() => null);
if (!response.ok || result?.status !== "PENDING") {
  throw new Error(`Xendit simulation failed (HTTP ${response.status}, ${
    result?.error_code ?? "unexpected response"
  }). Check the test transaction before retrying.`);
}
console.log("Simulation pending. Wait for the webhook, then refresh payment status.");
