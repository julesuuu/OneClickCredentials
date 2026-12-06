import * as React from "react";
import {
  EmailButton,
  EmailDetails,
  EmailHeading,
  EmailLayout,
  EmailNotice,
  EmailParagraph,
  type EmailTone,
} from "@/components/emails/email-layout";
import { documentCountLabel } from "@/lib/request-documents";

export interface DocumentRequestAppointment {
  dateLabel: string;
  sessionLabel: string;
}

export interface DocumentRequestStatusEmailProps {
  studentName: string;
  documentNames: string[];
  referenceNumber: string;
  status: string;
  declineReason?: string | null;
  actionUrl: string;
  appointment?: DocumentRequestAppointment | null;
}

interface StatusCopy {
  preview: string;
  heading: string;
  body: string;
  ctaLabel: string;
}

function getStatusCopy(
  status: string,
  documentNames: string[],
  appointment?: DocumentRequestAppointment | null,
): StatusCopy {
  const count = documentNames.length;
  const itemLabel = count === 1 ? documentNames[0] : documentCountLabel(count);

  switch (status) {
    case "Processing":
      return {
        preview: `Your application for ${itemLabel} is now being processed`,
        heading: "Application being processed",
        body: `Your application for ${itemLabel} is now being processed by the registrar's office. We will send you another update as soon as it is ready.`,
        ctaLabel: "View application status",
      };
    case "Ready":
      if (appointment) {
        return {
          preview: `Your application for ${itemLabel} is ready for pickup`,
          heading: "Ready for pickup",
          body: `Your ${itemLabel} ${
            count === 1 ? "is" : "are"
          } ready for pickup on ${appointment.dateLabel}, ${
            appointment.sessionLabel
          }.`,
          ctaLabel: "View pickup details",
        };
      }
      return {
        preview: `Your application for ${itemLabel} is ready for pickup`,
        heading: "Ready for pickup",
        body: `Great news! Your ${itemLabel} ${
          count === 1 ? "is" : "are"
        } now ready for pickup. Please schedule an appointment to claim your documents.`,
        ctaLabel: "Book pickup appointment",
      };
    case "Completed":
      return {
        preview: `Your application for ${itemLabel} has been completed`,
        heading: "Application completed",
        body: `Your application for ${itemLabel} has been marked as completed. Thank you for using OneClickCredentials.`,
        ctaLabel: "View my applications",
      };
    case "Rejected":
      return {
        preview: `Update on your application for ${itemLabel}`,
        heading: "Application rejected",
        body: `Unfortunately, your application for ${itemLabel} could not be approved.`,
        ctaLabel: "View my applications",
      };
    default:
      return {
        preview: `Application update: ${itemLabel}`,
        heading: "Application update",
        body: `Your application for ${itemLabel} has a new status: ${status}.`,
        ctaLabel: "View my applications",
      };
  }
}

function getTone(status: string): EmailTone {
  if (status === "Ready" || status === "Completed") return "success";
  if (status === "Rejected") return "danger";
  return "brand";
}

const DocumentRequestStatusEmail = ({
  studentName,
  documentNames,
  referenceNumber,
  status,
  declineReason,
  actionUrl,
  appointment,
}: DocumentRequestStatusEmailProps) => {
  const copy = getStatusCopy(status, documentNames, appointment);
  const isClaimPass = status === "Ready" && Boolean(appointment);

  const details = [
    { label: "Reference", value: referenceNumber },
    ...(appointment
      ? [
          { label: "Date", value: appointment.dateLabel },
          { label: "Session", value: appointment.sessionLabel },
        ]
      : []),
    {
      label: "Documents",
      value: documentNames.map((name, index) => (
        <React.Fragment key={name}>
          {index > 0 ? <br /> : null}
          {name}
        </React.Fragment>
      )),
    },
    { label: "Status", value: status },
  ];

  return (
    <EmailLayout
      preview={copy.preview}
      tone={getTone(status)}
      footerNote={
        isClaimPass
          ? "Show this email at the registrar counter."
          : "You are receiving this email because you submitted an application on OneClickCredentials."
      }
    >
      <EmailHeading>{copy.heading}</EmailHeading>
      <EmailParagraph>Hi {studentName},</EmailParagraph>
      <EmailParagraph>{copy.body}</EmailParagraph>

      <EmailDetails items={details} />

      {isClaimPass ? (
        <EmailNotice tone="neutral">
          Bring a valid ID. Collect within 30 days of this email.
        </EmailNotice>
      ) : null}

      {status === "Rejected" && declineReason ? (
        <EmailNotice title="Reason">{declineReason}</EmailNotice>
      ) : null}

      <EmailButton href={actionUrl}>{copy.ctaLabel}</EmailButton>
    </EmailLayout>
  );
};

export default DocumentRequestStatusEmail;
