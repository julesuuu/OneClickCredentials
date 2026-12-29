import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import {
  EmailButton,
  EmailDetails,
  EmailLayout,
  EmailMeta,
  EmailNotice,
} from "./email-layout";

describe("EmailLayout", () => {
  it("renders the preview, wordmark, footer, and tone bar", async () => {
    const html = await render(
      <EmailLayout preview="Ready for pickup" tone="success">
        <p>Body copy</p>
      </EmailLayout>,
    );
    expect(html).toContain("Ready for pickup");
    expect(html).toContain("OneClickCredentials");
    expect(html).toContain("Caloocan, Philippines");
    expect(html).toContain("#15803d");
    expect(html).toContain("Body copy");
  });

  it("renders an optional status pill and footer note", async () => {
    const html = await render(
      <EmailLayout
        preview="Verification approved"
        tone="success"
        statusLabel="Verified"
        footerNote="Show this email at the counter."
      >
        <p>Body</p>
      </EmailLayout>,
    );
    expect(html).toContain("Verified");
    expect(html).toContain("Show this email at the counter.");
  });

  it("uses table layout for the wordmark row", async () => {
    const html = await render(
      <EmailLayout preview="x" statusLabel="Verified">
        <p>Body</p>
      </EmailLayout>,
    );
    expect(html).not.toContain("display:flex");
  });

  it("sets the Inter system font stack, not a serif default", async () => {
    const html = await render(
      <EmailLayout preview="x">
        <p>Body</p>
      </EmailLayout>,
    );
    expect(html).toContain("Inter, -apple-system");
    expect(html).not.toContain("font-family:serif");
  });
});

describe("EmailMeta", () => {
  it("renders a deadline without an extra link", async () => {
    const html = await render(
      <EmailLayout preview="x">
        <EmailMeta>Expires in 24 hours.</EmailMeta>
      </EmailLayout>,
    );
    expect(html).toContain("Expires in 24 hours.");
    expect(html).not.toContain("href=");
  });
});

describe("EmailButton", () => {
  it("renders the href and label with the brand colour", async () => {
    const html = await render(
      <EmailButton href="https://example.com/a">View pickup details</EmailButton>,
    );
    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain("View pickup details");
    expect(html).toContain("#ca3500");
  });

  it("uses the danger colour when told to", async () => {
    const html = await render(
      <EmailButton href="https://example.com/d" tone="danger">
        Delete account
      </EmailButton>,
    );
    expect(html).toContain("#b91c1c");
  });
});

describe("EmailDetails", () => {
  it("renders labels and values in order", async () => {
    const html = await render(
      <EmailDetails
        items={[
          { label: "Reference", value: "OCC-2026-0042" },
          { label: "Status", value: "Ready for pickup" },
        ]}
      />,
    );
    expect(html.indexOf("Reference")).toBeLessThan(html.indexOf("Status"));
    expect(html).toContain("OCC-2026-0042");
  });

  it("escapes markup in values", async () => {
    const html = await render(
      <EmailDetails items={[{ label: "Name", value: "Dela Cruz <Jr.>" }]} />,
    );
    expect(html).toContain("&lt;Jr.&gt;");
    expect(html).not.toContain("<Jr.>");
  });
});

describe("EmailNotice", () => {
  it("renders a titled danger notice", async () => {
    const html = await render(
      <EmailNotice title="Reason">Missing clearance</EmailNotice>,
    );
    expect(html).toContain("Reason");
    expect(html).toContain("Missing clearance");
    expect(html).toContain("#fef2f2");
  });
});

it.each([
  ["Pending", "154,52,18"],
  ["Processing", "29,78,216"],
  ["Scheduled", "29,78,216"],
  ["Ready", "21,128,61"],
  ["Completed", "21,128,61"],
  ["Paid", "21,128,61"],
  ["Rejected", "185,28,28"],
  ["Failed", "185,28,28"],
  ["Cancelled", "185,28,28"],
  ["Refunded", "126,34,206"],
])("renders the %s pill independently of message tone", async (statusLabel, rgb) => {
  const html = await render(EmailLayout({ preview: "Update", statusLabel, children: null }));
  const pill = html.match(new RegExp(`<p [^>]*>${statusLabel}</p>`))?.[0];
  expect(pill).toContain(`;color:rgb(${rgb})`);
});
