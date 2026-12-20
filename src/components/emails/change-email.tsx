import {
  EmailButton,
  EmailHeading,
  EmailLayout,
  EmailMeta,
  EmailParagraph,
} from "@/components/emails/email-layout";

interface ChangeEmailEmailProps {
  username: string;
  newEmail: string;
  verifyUrl: string;
}

const ChangeEmailEmail = (props: ChangeEmailEmailProps) => {
  const { username, newEmail, verifyUrl } = props;

  return (
    <EmailLayout preview="Confirm your new email">
      <EmailHeading>Confirm your new email</EmailHeading>
      <EmailParagraph>
        Hi {username}, we received a request to change the sign-in email
        for your OneClick Credentials account to{" "}
        <strong>{newEmail}</strong>.
      </EmailParagraph>
      <EmailParagraph>
        If you didn’t request this, you can safely ignore this email.
      </EmailParagraph>

      <EmailButton href={verifyUrl}>Confirm new email</EmailButton>

      <EmailMeta url={verifyUrl}>
        This link expires in 24 hours for your security.
        <br />
        Having trouble? Paste this link into your browser:
      </EmailMeta>
    </EmailLayout>
  );
};

export default ChangeEmailEmail;
