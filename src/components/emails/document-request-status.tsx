import * as React from "react";
import { Img, Section, Text } from "@react-email/components";
import {
  DashboardAction,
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
  event?: "booked" | "rescheduled";
}

export interface DocumentRequestStatusEmailProps {
  studentName: string;
  documentNames: string[];
  referenceNumber: string;
  status: string;
  declineReason?: string | null;
  actionUrl: string | null;
  appointment?: DocumentRequestAppointment | null;
  qrSrc?: string;
}

interface StatusCopy {
  preview: string;
  heading: string;
  body: string;
  ctaLabel?: string;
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
        preview: `Your request for ${itemLabel} is now being processed`,
        heading: "Request being processed",
        body: `Your request for ${itemLabel} is now being processed by the registrar's office. We will send you another update as soon as it is ready.`,
        ctaLabel: "View request status",
      };
    case "Ready":
      if (appointment) {
        return {
          preview: `Pickup on ${appointment.dateLabel}, ${appointment.sessionLabel}`,
          heading: appointment.event ? `Pickup ${appointment.event}` : "Ready for pickup",
          body: `Your ${itemLabel} ${
            count === 1 ? "is" : "are"
          } ready for pickup on ${appointment.dateLabel}, ${
            appointment.sessionLabel
          }.`,
        };
      }
      return {
        preview: `Your request for ${itemLabel} is ready for pickup`,
        heading: "Ready for pickup",
        body: `Great news! Your ${itemLabel} ${
          count === 1 ? "is" : "are"
        } now ready for pickup. Please schedule an appointment to claim your documents.`,
        ctaLabel: "Book pickup appointment",
      };
    case "Completed":
      return {
        preview: `Your request for ${itemLabel} has been completed`,
        heading: "Request completed",
        body: `Your request for ${itemLabel} has been marked as completed. Thank you for using OneClickCredentials.`,
        ctaLabel: "View my requests",
      };
    case "Rejected":
      return {
        preview: `Update on your request for ${itemLabel}`,
        heading: "Request rejected",
        body: `Unfortunately, your request for ${itemLabel} could not be approved.`,
        ctaLabel: "View my requests",
      };
    default:
      return {
        preview: `Request update: ${itemLabel}`,
        heading: "Request update",
        body: `Your request for ${itemLabel} has been updated.`,
        ctaLabel: "View my requests",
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
  qrSrc,
}: DocumentRequestStatusEmailProps) => {
  const copy = getStatusCopy(status, documentNames, appointment);
  const isClaimPass = status === "Ready" && Boolean(appointment);

  const details = [
    ...(!isClaimPass ? [{ label: "Reference", value: referenceNumber }] : []),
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
  ];

  return (
    <EmailLayout
      preview={copy.preview}
      tone={getTone(status)}
      statusLabel={isClaimPass && appointment?.event ? "Scheduled" : status}
      footerNote={
        isClaimPass
          ? "Use your latest appointment confirmation if your schedule changes."
          : "You are receiving this email because you submitted a request on OneClickCredentials."
      }
    >
      <EmailHeading>{copy.heading}</EmailHeading>
      <EmailParagraph>Hi {studentName},</EmailParagraph>
      <EmailParagraph>{copy.body}</EmailParagraph>

      {isClaimPass && (
        <Section className="my-4 text-center">
          {qrSrc && (
            <Img
              src={qrSrc}
              alt="Pickup QR code"
              width="180"
              height="180"
              style={{ margin: "0 auto", maxWidth: "100%", height: "auto" }}
            />
          )}
          <Text className="my-1 font-mono text-[17px] font-semibold">{referenceNumber}</Text>
        </Section>
      )}

      <EmailDetails items={details} />

      {isClaimPass ? (
        <EmailNotice tone="neutral">
          Show {qrSrc ? "this QR code or the reference number" : "the reference number"} and a valid ID at the registrar counter.
          {" "}Please aim to collect within 30 days of the original Ready notice.
        </EmailNotice>
      ) : status === "Ready" ? (
        <EmailNotice tone="neutral">
          Bring a valid ID. Please aim to collect within 30 days of this email.
          {" "}We’ll email your pickup QR code once you book an appointment.
        </EmailNotice>
      ) : null}

      {status === "Rejected" && declineReason ? (
        <EmailNotice title="Reason">{declineReason}</EmailNotice>
      ) : null}

      {copy.ctaLabel && <DashboardAction href={actionUrl}>{copy.ctaLabel}</DashboardAction>}
    </EmailLayout>
  );
};

export default DocumentRequestStatusEmail;
