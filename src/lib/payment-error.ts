import { XenditError } from "@/lib/xendit";

// Provider messages and database errors can include customer data and signed URLs.
export function paymentErrorLabel(error: unknown): string {
  if (error instanceof XenditError && Number.isInteger(error.status)) {
    return `Xendit HTTP ${error.status}`;
  }
  if (error instanceof Error && error.name === "TimeoutError") return "Timeout";
  if (
    error && typeof error === "object" && "code" in error &&
    typeof error.code === "string" && /^P\d{4}$/.test(error.code)
  ) {
    return error.code;
  }
  return "Unclassified";
}
