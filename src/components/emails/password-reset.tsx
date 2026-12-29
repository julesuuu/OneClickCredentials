import {
  EmailButton,
  EmailHeading,
  EmailLayout,
  EmailMeta,
  EmailParagraph,
} from "@/components/emails/email-layout";

interface ForgotPasswordEmailProps {
  userEmail: string;
  username: string;
  resetUrl: string;
}

const ForgotPasswordEmail = (props: ForgotPasswordEmailProps) => {
  const { username, userEmail, resetUrl } = props;

  return (
    <EmailLayout preview="Reset your password">
      <EmailHeading>Reset your password</EmailHeading>
      <EmailParagraph>
        Hi {username}, we received a request to reset the password for your
        account associated with <strong>{userEmail}</strong>.
      </EmailParagraph>
      <EmailParagraph>
        If you didn’t request this, you can safely ignore this email.
      </EmailParagraph>

      <EmailButton href={resetUrl}>Reset password</EmailButton>

      <EmailMeta>This link expires in 1 hour.</EmailMeta>
    </EmailLayout>
  );
};

export default ForgotPasswordEmail;
