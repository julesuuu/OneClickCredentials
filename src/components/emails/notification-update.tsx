import {
  DashboardAction,
  EmailDetails,
  EmailHeading,
  EmailLayout,
  EmailNotice,
  EmailParagraph,
  type EmailTone,
} from "@/components/emails/email-layout";

export type NotificationTone = "info" | "success" | "danger";

export interface NotificationEmailDetail {
  label: string;
  value: string;
}

export interface NotificationUpdateEmailProps {
  studentName: string;
  title: string;
  message: string;
  tone?: NotificationTone;
  badgeText?: string;
  details?: NotificationEmailDetail[];
  reason?: string | null;
  actionLabel?: string;
  actionUrl: string | null;
}

const toneToLayoutTone: Record<NotificationTone, EmailTone> = {
  info: "brand",
  success: "success",
  danger: "danger",
};

const NotificationUpdateEmail = ({
  studentName,
  title,
  message,
  tone = "info",
  badgeText,
  details,
  reason,
  actionLabel = "Open Dashboard",
  actionUrl,
}: NotificationUpdateEmailProps) => {
  return (
    <EmailLayout
      preview={title}
      tone={toneToLayoutTone[tone]}
      statusLabel={badgeText}
      footerNote="This is an automated notification from OneClickCredentials."
    >
      <EmailHeading>{title}</EmailHeading>
      <EmailParagraph>Hi {studentName},</EmailParagraph>
      <EmailParagraph>{message}</EmailParagraph>

      {details && details.length > 0 ? (
        <EmailDetails items={details} />
      ) : null}

      {reason ? <EmailNotice title="Reason">{reason}</EmailNotice> : null}

      <DashboardAction href={actionUrl}>{actionLabel}</DashboardAction>
    </EmailLayout>
  );
};

export default NotificationUpdateEmail;
