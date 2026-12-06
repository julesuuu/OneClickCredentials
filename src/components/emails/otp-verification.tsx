import * as React from "react";
import { Section, Text } from "@react-email/components";
import {
  EmailHeading,
  EmailLayout,
  EmailMeta,
  EmailParagraph,
} from "@/components/emails/email-layout";

type OTPType =
  | "sign-in"
  | "email-verification"
  | "forget-password"
  | "two-factor"
  | "change-email";

interface OTPVerificationProps {
  username: string;
  otp: string;
  type: OTPType;
}

const getTitle = (type: OTPType) => {
  switch (type) {
    case "sign-in":
      return "Your Sign-In Code";
    case "email-verification":
      return "Verify Your Email Address";
    case "forget-password":
      return "Password Reset Code";
    case "two-factor":
      return "Two-Factor Authentication Code";
    case "change-email":
      return "Email Change Verification Code";
    default:
      return "Verification Code";
  }
};

const getMessage = (type: OTPType, username: string) => {
  switch (type) {
    case "sign-in":
      return `Hi there, ${username}. Use the code below to sign in to your account.`;
    case "email-verification":
      return `Hi there, ${username}. Thanks for signing up! Use the code below to verify your email address.`;
    case "forget-password":
      return `Hi there, ${username}. Someone requested a password reset. Use the code below to reset your password.`;
    case "two-factor":
      return `Hi there, ${username}. Use the code below to complete your sign-in.`;
    case "change-email":
      return `Hi there, ${username}. Use the code below to confirm your new email address.`;
    default:
      return `Hi there, ${username}. Use the code below to complete your action.`;
  }
};

const getIgnoreText = (type: OTPType) => {
  switch (type) {
    case "sign-in":
      return "If you didn't request this code, you can safely ignore this email.";
    case "email-verification":
      return "If you didn't create an account, you can safely ignore this email.";
    case "forget-password":
      return "If you didn't request a password reset, you can safely ignore this email.";
    case "two-factor":
      return "If you didn't request this code, you can safely ignore this email.";
    case "change-email":
      return "If you didn't request this email change, you can safely ignore this email.";
    default:
      return "If you didn't request this code, you can safely ignore this email.";
  }
};

const getCodeLabel = (type: OTPType) => {
  switch (type) {
    case "sign-in":
      return "Sign-in code";
    case "email-verification":
      return "Verification code";
    case "forget-password":
      return "Reset code";
    case "two-factor":
      return "Authentication code";
    case "change-email":
      return "Confirmation code";
    default:
      return "Verification code";
  }
};

const OTPVerificationEmail = (props: OTPVerificationProps) => {
  const { username, otp, type } = props;
  const title = getTitle(type);
  const message = getMessage(type, username);
  const ignoreText = getIgnoreText(type);

  return (
    <EmailLayout preview={title}>
      <EmailHeading>{title}</EmailHeading>
      <EmailParagraph>{message}</EmailParagraph>

      <Section className="bg-[#fafaf9] border border-solid border-[#e7e5e4] rounded-[8px] px-4 py-4 mt-5 text-center">
        <Text className="text-[11px] text-[#78716c] m-0 mb-1">
          {getCodeLabel(type)}
        </Text>
        <Text
          className="text-[32px] font-semibold tracking-[0.14em] text-[#1c1917] m-0"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {otp}
        </Text>
      </Section>

      <EmailMeta>
        Expires in 5 minutes.
        <br />
        {ignoreText}
      </EmailMeta>
    </EmailLayout>
  );
};

export default OTPVerificationEmail;
