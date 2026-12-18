import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UserRound } from "lucide-react";
import { ProfileSection } from "./profile-section";

describe("ProfileSection", () => {
  it("renders an optional action alongside its heading and keeps its rows", () => {
    const html = renderToStaticMarkup(
      <ProfileSection
        title="Personal Information"
        icon={UserRound}
        action={<a href="/dashboard/profile" aria-label="Edit profile">Edit</a>}
        rows={[{ label: "First name", value: "Julius" }]}
      />,
    );

    expect(html).toContain("Personal Information");
    expect(html).toContain('href="/dashboard/profile"');
    expect(html).toContain('aria-label="Edit profile"');
    expect(html).toContain("First name");
    expect(html).toContain("Julius");
  });

  it("marks optional values and switches to two columns only in wide containers", () => {
    const html = renderToStaticMarkup(
      <ProfileSection
        title="Student details"
        icon={UserRound}
        rows={[
          { label: "Learner Reference Number", value: null, optional: true },
          { label: "Course", value: "BSIT" },
        ]}
      />,
    );

    expect(html).toContain('class="grid grid-cols-1 gap-x-6 gap-y-2 @lg:grid-cols-2"');
    expect(html.replace(/<[^>]+>/g, "")).toContain(
      "Learner Reference Number (optional)",
    );
    expect(html).toContain("(optional)");
    expect(html).toContain("Not provided");
    expect(html).toContain("BSIT");
  });
});
