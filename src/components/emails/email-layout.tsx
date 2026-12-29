import * as React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";

export type EmailTone = "brand" | "success" | "danger";

export const EMAIL_FONT_FAMILY =
  'Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const EMAIL_COLORS = {
  page: "#f5f5f4",
  surface: "#ffffff",
  ink: "#1c1917",
  body: "#57534e",
  muted: "#78716c",
  hairline: "#e7e5e4",
  panel: "#fafaf9",
  brand: "#ca3500",
  success: "#15803d",
  danger: "#b91c1c",
  dangerPanel: "#fef2f2",
  dangerBorder: "#fecaca",
} as const;

/**
 * `word-break: break-all` alone does not shrink a table cell's min-content
 * width in Chromium, so a long URL or reference number can push the 600px
 * card past the viewport. `overflow-wrap: anywhere` does, and only breaks
 * when a line would otherwise overflow.
 */
const WRAP: React.CSSProperties = {
  overflowWrap: "anywhere",
};

const barColor: Record<EmailTone, string> = {
  brand: EMAIL_COLORS.brand,
  success: EMAIL_COLORS.success,
  danger: EMAIL_COLORS.danger,
};

function pillClassName(status: string, tone: EmailTone) {
  const green = "bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0]";
  const red = "bg-[#fef2f2] text-[#b91c1c] border-[#fecaca]";
  switch (status) {
    case "Ready":
    case "Completed":
    case "Paid":
      return green;
    case "Rejected":
    case "Failed":
    case "Cancelled":
      return red;
    case "Pending":
      return "bg-[#fff7ed] text-[#9a3412] border-[#fed7aa]";
    case "Processing":
    case "Scheduled":
      return "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]";
    case "Refunded":
      return "bg-[#faf5ff] text-[#7e22ce] border-[#e9d5ff]";
    default:
      if (tone === "success") return green;
      if (tone === "danger") return red;
      return "bg-[#fafaf9] text-[#57534e] border-[#e7e5e4]";
  }
}

export interface EmailLayoutProps {
  preview: string;
  tone?: EmailTone;
  statusLabel?: string;
  footerNote?: string;
  children: React.ReactNode;
}

export function EmailLayout({
  preview,
  tone = "brand",
  statusLabel,
  footerNote,
  children,
}: EmailLayoutProps) {
  return (
    <Html lang="en" dir="ltr">
      <Head>
        <style>
          {`body, table, td, p, a, span { font-family: ${EMAIL_FONT_FAMILY}; }`}
        </style>
      </Head>
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body
          className="bg-[#f5f5f4] m-0 px-3 py-10"
          style={{ fontFamily: EMAIL_FONT_FAMILY }}
        >
          <Container className="bg-[#ffffff] border border-solid border-[#e7e5e4] rounded-[10px] max-w-[600px] mx-auto overflow-hidden">
            <Hr
              style={{
                borderTop: `3px solid ${barColor[tone]}`,
                margin: 0,
                borderRadius: "10px 10px 0 0",
              }}
            />

            <Section className="px-7 pt-7 pb-6">
              <Row>
                <Column style={{ verticalAlign: "middle" }}>
                  <Text className="text-[11px] font-semibold text-[#1c1917] m-0">
                    <span
                      style={{
                        display: "inline-block",
                        width: 9,
                        height: 9,
                        borderRadius: 2,
                        backgroundColor: EMAIL_COLORS.brand,
                        marginRight: 7,
                        verticalAlign: "middle",
                      }}
                    />
                    OneClickCredentials
                  </Text>
                </Column>
                {statusLabel ? (
                  <Column style={{ verticalAlign: "middle", textAlign: "right" }}>
                    <Text
                      className={`inline-block text-[11px] font-semibold px-2 py-[2px] rounded-full border border-solid m-0 ${pillClassName(statusLabel, tone)}`}
                    >
                      {statusLabel}
                    </Text>
                  </Column>
                ) : null}
              </Row>

              {children}
            </Section>

            <Section
              className="bg-[#fafaf9] px-7 py-5"
              style={{ borderTop: `1px solid ${EMAIL_COLORS.hairline}` }}
            >
              {footerNote ? (
                <Text className="text-[11px] leading-[1.65] text-[#78716c] m-0 mb-1">
                  {footerNote}
                </Text>
              ) : null}
              <Text className="text-[11px] leading-[1.65] text-[#78716c] m-0">
                OneClickCredentials · Caloocan, Philippines
              </Text>
              <Text className="text-[11px] leading-[1.65] text-[#78716c] m-0">
                © 2026 OneClickCredentials
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export function EmailHeading({ children }: { children: React.ReactNode }) {
  return (
    <Text className="text-[22px] font-semibold tracking-[-0.02em] leading-[1.3] text-[#1c1917] mt-5 mb-0">
      {children}
    </Text>
  );
}

export function EmailParagraph({ children }: { children: React.ReactNode }) {
  return (
    <Text
      className="text-[15px] leading-[1.6] text-[#57534e] mt-2 mb-0"
      style={WRAP}
    >
      {children}
    </Text>
  );
}

export function EmailMeta({ children }: { children: React.ReactNode }) {
  return (
    <Section
      className="mt-5 pt-4"
      style={{ borderTop: `1px solid ${EMAIL_COLORS.hairline}` }}
    >
      <Text className="text-[11px] leading-[1.65] text-[#78716c] m-0">
        {children}
      </Text>
    </Section>
  );
}

export interface EmailDetailItem {
  label: string;
  value: React.ReactNode;
}

export function EmailDetails({ items }: { items: EmailDetailItem[] }) {
  return (
    <Section
      className="mt-5"
      style={{ borderTop: `1px solid ${EMAIL_COLORS.hairline}` }}
    >
      {items.map((item, index) => (
        <Section
          key={item.label}
          className="py-2.5"
          style={
            index < items.length - 1
              ? { borderBottom: `1px solid ${EMAIL_COLORS.hairline}` }
              : undefined
          }
        >
          <Text className="text-[11px] text-[#78716c] m-0 mb-0.5">
            {item.label}
          </Text>
          <Text
            className="text-[14px] leading-[1.5] text-[#1c1917] m-0"
            style={{ ...WRAP, wordBreak: "break-word" }}
          >
            {item.value}
          </Text>
        </Section>
      ))}
    </Section>
  );
}

export function DashboardAction({
  href,
  children,
}: {
  href: string | null;
  children: React.ReactNode;
}) {
  return href === null ? (
    <EmailParagraph>
      Sign in to OneClickCredentials and open Transactions to find your request.
    </EmailParagraph>
  ) : (
    <EmailButton href={href}>{children}</EmailButton>
  );
}

export function EmailButton({
  href,
  tone = "brand",
  children,
}: {
  href: string;
  tone?: "brand" | "danger";
  children: React.ReactNode;
}) {
  const background = tone === "danger" ? "#b91c1c" : "#ca3500";

  return (
    <Button
      href={href}
      className="inline-block text-white text-[14px] font-semibold px-[22px] py-3 rounded-[6px] no-underline mt-5"
      style={{ backgroundColor: background, fontFamily: EMAIL_FONT_FAMILY }}
    >
      {children}
    </Button>
  );
}

export function EmailNotice({
  title,
  tone = "danger",
  children,
}: {
  title?: string;
  tone?: "danger" | "neutral";
  children: React.ReactNode;
}) {
  const palette =
    tone === "danger"
      ? {
          background: EMAIL_COLORS.dangerPanel,
          border: EMAIL_COLORS.dangerBorder,
          text: EMAIL_COLORS.danger,
        }
      : {
          background: EMAIL_COLORS.panel,
          border: EMAIL_COLORS.hairline,
          text: EMAIL_COLORS.body,
        };

  return (
    <Section
      className="mt-5 px-4 py-3.5 rounded-[8px]"
      style={{
        backgroundColor: palette.background,
        border: `1px solid ${palette.border}`,
      }}
    >
      {title ? (
        <Text
          className="text-[12px] font-semibold m-0 mb-1"
          style={{ color: palette.text }}
        >
          {title}
        </Text>
      ) : null}
      <Text
        className="text-[13px] leading-[1.55] m-0"
        style={{ color: palette.text, ...WRAP }}
      >
        {children}
      </Text>
    </Section>
  );
}
