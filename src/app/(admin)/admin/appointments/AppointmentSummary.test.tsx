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

import { AppointmentSummary } from "./AppointmentSummary";
import type { AppointmentWithRelations } from "./actions";

const appointment = {
  id: "a1",
  date: new Date("2026-12-18T00:00:00Z"),
  timeSlot: "AM",
  status: "Scheduled",
  notes: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  documentRequest: {
    id: "r1",
    referenceNumber: "REQ-1",
    items: [{ documentType: { name: "Transcript" } }],
    user: {
      email: "j@x.com",
      studentProfile: {
        id: "s1",
        fullName: "Juan Dela Cruz",
        studentNumber: "2024-001",
        course: "BSIT",
        yearLevel: "FIRST_YEAR",
      },
    },
  },
} as unknown as AppointmentWithRelations;

describe("AppointmentSummary", () => {
  it("renders appointment, student, documents, and request link", () => {
    const html = renderToStaticMarkup(
      <AppointmentSummary appointment={appointment} />,
    );
    expect(html).toContain("Juan Dela Cruz");
    expect(html).toContain("Transcript");
    expect(html).toContain("AM Session");
    expect(html).toContain('href="/admin/requests?request=r1');
  });
});
