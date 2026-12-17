import type { AnchorHTMLAttributes, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { LookupAccountTab } from "./LookupAccountTab";
import { LookupAppointmentsTab } from "./LookupAppointmentsTab";
import { LookupRequestsTab } from "./LookupRequestsTab";

describe("lookup tab panels", () => {
  it("shows an unavailable message when account details are hidden or missing", () => {
    const html = renderToStaticMarkup(
      <LookupAccountTab
        account={null}
        viewer={{ id: "a1", role: "admin" }}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
      />,
    );
    expect(html).toContain("Account details are not available for this user.");
  });

  it("shows an error with retry for account load failures", () => {
    const html = renderToStaticMarkup(
      <LookupAccountTab
        account={undefined}
        viewer={{ id: "a1", role: "admin" }}
        isLoading={false}
        isError={true}
        onRetry={vi.fn()}
      />,
    );
    expect(html).toContain("Could not load this account.");
    expect(html).toContain("Retry");
  });

  it("shows empty and populated states for requests", () => {
    const empty = renderToStaticMarkup(
      <LookupRequestsTab
        requests={[]}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        selectedRequestId={null}
        onSelectRequest={vi.fn()}
      />,
    );
    expect(empty).toContain("No requests yet.");

    const populated = renderToStaticMarkup(
      <LookupRequestsTab
        requests={[
          {
            id: "r1",
            referenceNumber: "REQ-1",
            status: "Pending",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
        ]}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        selectedRequestId={null}
        onSelectRequest={vi.fn()}
      />,
    );
    expect(populated).toContain("REQ-1");
    expect(populated).toContain("Pending");
  });

  it("shows the empty state for appointments", () => {
    const html = renderToStaticMarkup(
      <LookupAppointmentsTab
        appointments={[]}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        selectedAppointmentId={null}
        onSelectAppointment={vi.fn()}
      />,
    );
    expect(html).toContain("No appointments yet.");
  });

  it("preserves the missing-record states for a selected hit with no remaining records", () => {
    const request = renderToStaticMarkup(
      <LookupRequestsTab
        requests={[]}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        selectedRequestId="removed-request"
        onSelectRequest={vi.fn()}
      >
        <p>Request not found.</p>
      </LookupRequestsTab>,
    );
    expect(request).toContain("Request not found.");
    expect(request).not.toContain("No requests yet.");

    const appointment = renderToStaticMarkup(
      <LookupAppointmentsTab
        appointments={[]}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        selectedAppointmentId="removed-appointment"
        onSelectAppointment={vi.fn()}
      >
        <p>Appointment not found.</p>
      </LookupAppointmentsTab>,
    );
    expect(appointment).toContain("Appointment not found.");
    expect(appointment).not.toContain("No appointments yet.");
  });
});
