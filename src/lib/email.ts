import type { ReactElement } from "react";
import { Resend } from "resend";
import DocumentRequestStatusEmail from "@/components/emails/document-request-status";
import NotificationUpdateEmail, {
  type NotificationEmailDetail,
  type NotificationTone,
} from "@/components/emails/notification-update";
import { formatDateOnly } from "@/lib/appointment-rules";
import { documentCountLabel } from "@/lib/request-documents";

export type SendEmailResult =
  | { sent: true; id?: string }
  | { sent: false; failure: "skipped" | "failed" | "unconfirmed"; reason: string };

interface SendEmailInput {
  to: string;
  subject: string;
  react: ReactElement;
}

export interface DocumentRequestEmailInput {
  to: string;
  studentName: string;
  requestId: string;
  documentNames: string[];
  referenceNumber: string;
  status: string;
  declineReason?: string | null;
  appointment?: { date: Date | string; timeSlot: string } | null;
}

export interface StudentNotificationEmailInput {
  to: string;
  studentName: string;
  subject: string;
  title: string;
  message: string;
  tone?: NotificationTone;
  badgeText?: string;
  details?: NotificationEmailDetail[];
  reason?: string | null;
  actionLabel?: string;
  actionPath: string;
}

let cachedResend: { apiKey: string; client: Resend } | null = null;

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;

  if (!cachedResend || cachedResend.apiKey !== apiKey) {
    cachedResend = { apiKey, client: new Resend(apiKey) };
  }
  return cachedResend.client;
}

function getEmailSender(): string | null {
  const address =
    process.env.EMAIL_SENDER_ADDRESS?.trim() ||
    process.env.EMAIL_DEFAULT_SENDER?.trim();

  if (!address) return null;

  const name = process.env.EMAIL_SENDER_NAME?.trim() || "OneClickCredentials";

  return `${name} <${address}>`;
}

export function getAppUrl(path: string): string {
  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    "http://localhost:3000";

  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

// Apple rejected linked student notices with HM08. Keep auth links separate.
function notificationUrl(to: string, path: string): string | null {
  return /@(?:icloud|me|mac)\.com$/i.test(to.trim()) ? null : getAppUrl(path);
}

export async function sendEmail({
  to,
  subject,
  react,
}: SendEmailInput): Promise<SendEmailResult> {
  const recipient = to.trim();
  if (!recipient) {
    return { sent: false, failure: "skipped", reason: "Missing recipient email" };
  }

  const resend = getResendClient();
  const from = getEmailSender();

  if (!resend || !from) {
    console.warn(
      `[email] Skipping "${subject}" to ${recipient}: RESEND_API_KEY or sender address is not configured.`,
    );
    return { sent: false, failure: "skipped", reason: "Email service is not configured" };
  }

  try {
    const result = await resend.emails.send({
      from,
      to: recipient,
      subject,
      react,
    });

    if (result.error) {
      console.error(
        `[email] Failed to send "${subject}" to ${recipient}:`,
        result.error,
      );
      // Resend can return a transport error instead of throwing on timeout.
      const { statusCode, message } = result.error;
      return {
        sent: false,
        failure: statusCode === null || statusCode >= 500 ? "unconfirmed" : "failed",
        reason: message,
      };
    }

    return { sent: true, id: result.data?.id };
  } catch (error) {
    console.error(
      `[email] Unexpected error sending "${subject}" to ${recipient}:`,
      error,
    );
    return {
      sent: false,
      failure: "unconfirmed",
      reason: error instanceof Error ? error.message : "Unknown email error",
    };
  }
}

function getDocumentRequestEmailSubject(
  status: string,
  documentNames: string[],
): string {
  const label =
    documentNames.length === 1
      ? documentNames[0]
      : documentCountLabel(documentNames.length);

  switch (status) {
    case "Processing":
      return `Your ${label} request is being processed`;
    case "Ready":
      return documentNames.length === 1
        ? `Your ${label} is ready for pickup`
        : `Your ${label} are ready for pickup`;
    case "Completed":
      return `Your ${label} request has been completed`;
    case "Rejected":
      return `Your ${label} request was rejected`;
    default:
      return `Request update: ${label} (${status})`;
  }
}

function getSessionLabel(timeSlot: string): string {
  if (timeSlot === "AM") return "AM Session (8:00 - 12:00)";
  if (timeSlot === "PM") return "PM Session (1:00 - 5:00)";
  return timeSlot?.trim() || "Session to be confirmed";
}

export async function sendDocumentRequestStatusEmail({
  to,
  studentName,
  requestId,
  documentNames,
  referenceNumber,
  status,
  declineReason,
  appointment: bookedAppointment,
}: DocumentRequestEmailInput): Promise<SendEmailResult> {
  const appointment = bookedAppointment
    ? {
        dateLabel: formatDateOnly(bookedAppointment.date, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        sessionLabel: getSessionLabel(bookedAppointment.timeSlot),
      }
    : null;

  const actionPath =
    status === "Ready" && !appointment
      ? `/dashboard/requests/${encodeURIComponent(requestId)}?step=appointment`
      : "/dashboard/transactions";

  return sendEmail({
    to,
    subject: getDocumentRequestEmailSubject(status, documentNames),
    react: DocumentRequestStatusEmail({
      studentName: studentName || "Student",
      documentNames,
      referenceNumber,
      status,
      declineReason,
      appointment,
      actionUrl: notificationUrl(to, actionPath),
    }),
  });
}

export async function sendStudentNotificationEmail({
  to,
  studentName,
  subject,
  title,
  message,
  tone,
  badgeText,
  details,
  reason,
  actionLabel,
  actionPath,
}: StudentNotificationEmailInput): Promise<SendEmailResult> {
  return sendEmail({
    to,
    subject,
    react: NotificationUpdateEmail({
      studentName: studentName || "Student",
      title,
      message,
      tone,
      badgeText,
      details,
      reason,
      actionLabel,
      actionUrl: notificationUrl(to, actionPath),
    }),
  });
}
