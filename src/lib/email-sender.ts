export function getEmailSender(channel: "auth" | "updates") {
  const support =
    process.env.EMAIL_SENDER_ADDRESS?.trim() ||
    process.env.EMAIL_DEFAULT_SENDER?.trim();
  if (!support) return null;

  const name = process.env.EMAIL_SENDER_NAME?.trim() || "OneClickCredentials";
  const domain = process.env.EMAIL_TRANSACTIONAL_DOMAIN?.trim();
  if (!domain) return { from: `${name} <${support}>` };

  return { from: `${name} <${channel}@${domain}>`, replyTo: support };
}
