import type { ReactElement } from "react";
import { Resend, type Attachment } from "resend";
import { claimQrPng } from "@/lib/claim-qr";
import DocumentRequestStatusEmail from "@/components/emails/document-request-status";
import NotificationUpdateEmail, {
  type NotificationEmailDetail,
  type NotificationTone,
} from "@/components/emails/notification-update";
import { formatDateOnly } from "@/lib/appointment-rules";
import { getEmailSender } from "@/lib/email-sender";
import { documentCountLabel } from "@/lib/request-documents";

export type SendEmailResult =
  | { sent: true; id?: string }
  | { sent: false; failure: "skipped" | "failed" | "unconfirmed"; reason: string };

interface SendEmailInput {
  to: string;
  subject: string;
  react: ReactElement;
  attachments?: Attachment[];
}

export interface DocumentRequestEmailInput {
  to: string;
  studentName: string;
  requestId: string;
  documentNames: string[];
  referenceNumber: string;
  status: string;
  declineReason?: string | null;
  appointment?: {
    date: Date | string;
    timeSlot: string;
    event?: "booked" | "rescheduled";
  } | null;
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
  attachments,
}: SendEmailInput): Promise<SendEmailResult> {
  const recipient = to.trim();
  if (!recipient) {
    return { sent: false, failure: "skipped", reason: "Missing recipient email" };
  }

  // Provider errors can echo recipients, document names and signed URLs.
  // Keep logs and failure reasons limited to application-defined messages.
  try {
    const resend = getResendClient();
    const sender = getEmailSender("updates");
    if (!resend || !sender) {
      console.warn("[email] Notification skipped: missing configuration.");
      return { sent: false, failure: "skipped", reason: "Email service is not configured" };
    }

    const result = await resend.emails.send({
      ...sender,
      to: recipient,
      subject,
      react,
      ...(attachments && { attachments }),
    });

    if (result.error) {
      const { statusCode } = result.error;
      if (statusCode === null || statusCode >= 500) {
        console.error("[email] Notification unconfirmed: provider unavailable.");
        return { sent: false, failure: "unconfirmed", reason: "Provider unavailable" };
      }
      console.error("[email] Notification rejected by provider.");
      return { sent: false, failure: "failed", reason: "Provider rejected notification" };
    }

    return { sent: true, id: result.data?.id };
  } catch {
    console.error("[email] Notification unconfirmed: submission exception.");
    return { sent: false, failure: "unconfirmed", reason: "Submission exception" };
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
  const appointment = status === "Ready" && bookedAppointment
    ? {
        dateLabel: formatDateOnly(bookedAppointment.date, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        sessionLabel: getSessionLabel(bookedAppointment.timeSlot),
        event: bookedAppointment.event,
      }
    : null;

  const actionPath =
    status === "Ready" && !appointment
      ? `/dashboard/requests/${encodeURIComponent(requestId)}?step=appointment`
      : "/dashboard/transactions";

  const png = appointment
    ? await claimQrPng(referenceNumber).catch(() => {
        console.warn("[email] Pickup QR unavailable; including the reference number only.");
        return null;
      })
    : null;
  const contentId = "pickup-qr";
  return sendEmail({
    to,
    subject: appointment?.event
      ? `Pickup ${appointment.event} — ${referenceNumber}`
      : getDocumentRequestEmailSubject(status, documentNames),
    attachments: png ? [{
      filename: "pickup.png", contentId, contentType: "image/png", content: png,
    }] : undefined,
    react: DocumentRequestStatusEmail({
      studentName: studentName || "Student",
      documentNames,
      referenceNumber,
      status,
      declineReason,
      appointment,
      qrSrc: png ? `cid:${contentId}` : undefined,
      actionUrl: appointment ? null : notificationUrl(to, actionPath),
    }),
  });
}

function notificationMessage({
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
}: StudentNotificationEmailInput): SendEmailInput {
  return {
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
  };
}

export function sendStudentNotificationEmail(input: StudentNotificationEmailInput) {
  return sendEmail(notificationMessage(input));
}

export async function sendClosureEmails(inputs: StudentNotificationEmailInput[]) {
  const outcomes = Array<"skipped" | "unconfirmed" | "failed" | "accepted">(inputs.length)
    .fill("unconfirmed");
  const resend = getResendClient();
  const sender = getEmailSender("updates");
  if (!resend || !sender) {
    console.warn("[email] Closure notices skipped: missing configuration.");
    return outcomes.fill("skipped");
  }
  for (let i = 0; i < inputs.length; i += 100) {
    try {
      const messages = inputs.slice(i, i + 100).map((input) => ({
        ...sender, ...notificationMessage(input),
      }));
      const result = await resend.batch.send(messages, { batchValidation: "permissive" });
      const rejected = new Set(result.data?.errors?.map((error) => error.index));
      const complete = !result.error && result.data?.data?.length === messages.length - rejected.size &&
        [...rejected].every((index) => Number.isInteger(index) && index >= 0 && index < messages.length);
      if (complete) {
        messages.forEach((_, index) => {
          outcomes[i + index] = rejected.has(index) ? "failed" : "accepted";
        });
      }
      if (result.error || result.data?.errors?.length) {
        console.error("[email] Some closure notices were rejected.");
      }
    } catch {
      console.error("[email] Closure notice submission unconfirmed.");
    }
  }
  return outcomes;
}
