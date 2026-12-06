import {
  EmailButton,
  EmailHeading,
  EmailLayout,
  EmailMeta,
  EmailNotice,
  EmailParagraph,
} from "@/components/emails/email-layout";

interface DeleteAccountEmailProps {
  userEmail: string;
  username: string;
  deleteUrl: string;
}

const DeleteAccountEmail = (props: DeleteAccountEmailProps) => {
  const { username, userEmail, deleteUrl } = props;

  return (
    <EmailLayout preview="Delete Account" tone="danger">
      <EmailHeading>Delete account</EmailHeading>
      <EmailParagraph>
        Hi {username}, we received a request to permanently delete the account
        associated with <strong>{userEmail}</strong>.
      </EmailParagraph>

      <EmailNotice title="This can’t be undone">
        Deleting your account removes your requests, documents, and history
        permanently.
      </EmailNotice>

      <EmailButton href={deleteUrl} tone="danger">
        Delete account
      </EmailButton>

      <EmailMeta url={deleteUrl}>
        This link expires in 24 hours for your security.
        <br />
        If you didn’t request this, you can safely ignore this email.
        <br />
        Having trouble? Paste this link into your browser:
      </EmailMeta>
    </EmailLayout>
  );
};

export default DeleteAccountEmail;
