import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement, type ReactElement } from "react";
import { render } from "@react-email/render";
import { claimQrPng } from "../src/lib/claim-qr";
import DeleteAccountEmail from "../src/components/emails/delete-account";
import DocumentRequestStatusEmail from "../src/components/emails/document-request-status";
import NotificationUpdateEmail from "../src/components/emails/notification-update";
import OTPVerificationEmail from "../src/components/emails/otp-verification";
import ForgotPasswordEmail from "../src/components/emails/password-reset";

const OUT_DIR = join(process.cwd(), ".email-preview");
const APP_URL = "https://oneclickapp.online";

interface PreviewEmail {
  name: string;
  element: ReactElement;
}

const previewEmails = (qrSrc: string): PreviewEmail[] => [
  {
    name: "01-sign-in-code",
    element: createElement(OTPVerificationEmail, {
      username: "Jules",
      otp: "482913",
      type: "sign-in",
    }),
  },
  {
    name: "02-password-reset",
    element: createElement(ForgotPasswordEmail, {
      username: "Jules",
      userEmail: "jules@email.com",
      resetUrl: `${APP_URL}/auth/reset-password?token=8f2c1d7a9b4e6f0a2c5d8e1b4a7f0c3d`,
    }),
  },
  {
    name: "03-delete-account",
    element: createElement(DeleteAccountEmail, {
      username: "Jules",
      userEmail: "jules@email.com",
      deleteUrl: `${APP_URL}/auth/delete-account?token=3ad9f2c8b1e4a7d0c3f6b9e2a5d8c1f4`,
    }),
  },
  {
    name: "04-document-ready",
    element: createElement(DocumentRequestStatusEmail, {
      studentName: "Juan Dela Cruz",
      documentNames: ["Transcript of Records"],
      referenceNumber: "OCC-2026-0042",
      status: "Ready",
      qrSrc,
      appointment: {
        dateLabel: "Saturday, December 12, 2026",
        sessionLabel: "AM Session (8:00 - 12:00)",
      },
      actionUrl: `${APP_URL}/dashboard/transactions`,
    }),
  },
  {
    name: "05-document-ready-no-booking",
    element: createElement(DocumentRequestStatusEmail, {
      studentName: "Juan Dela Cruz",
      documentNames: ["Transcript of Records", "Good Moral Certificate"],
      referenceNumber: "OCC-2026-0043",
      status: "Ready",
      appointment: null,
      actionUrl: `${APP_URL}/dashboard/requests/req_1?step=appointment`,
    }),
  },
  {
    name: "06-document-rejected",
    element: createElement(DocumentRequestStatusEmail, {
      studentName: "Juan Dela Cruz",
      documentNames: ["Transcript of Records"],
      referenceNumber: "OCC-2026-0042",
      status: "Rejected",
      declineReason: "Missing clearance from the accounting office.",
      appointment: null,
      actionUrl: `${APP_URL}/dashboard/transactions`,
    }),
  },
  {
    name: "07-notification-verified",
    element: createElement(NotificationUpdateEmail, {
      studentName: "Maria Santos",
      title: "Verification approved",
      message: "Your profile has been verified. You can now submit document requests.",
      tone: "success",
      badgeText: "Verified",
      details: [{ label: "Student no.", value: "2024-0001" }],
      actionLabel: "Start a request",
      actionUrl: `${APP_URL}/dashboard/requests/new`,
    }),
  },
];

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const png = await claimQrPng("OCC-2026-0042");
  if (!png) throw new Error("Invalid preview reference");
  for (const email of previewEmails(`data:image/png;base64,${png.toString("base64")}`)) {
    const html = await render(email.element);
    const file = join(OUT_DIR, `${email.name}.html`);
    await writeFile(file, html, "utf8");
    console.log(file);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
