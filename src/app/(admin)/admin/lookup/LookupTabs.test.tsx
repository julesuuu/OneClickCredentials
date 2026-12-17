import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LookupTabs } from "./LookupTabs";

describe("LookupTabs", () => {
  it("renders Account, Requests, Appointments tabs with the active one selected", () => {
    const html = renderToStaticMarkup(
      <LookupTabs tab="requests" onTabChange={() => {}} />,
    );
    expect(html).toContain('role="tablist"');
    expect(html.indexOf(">Account<")).toBeLessThan(
      html.indexOf(">Requests<"),
    );
    expect(html.indexOf(">Requests<")).toBeLessThan(
      html.indexOf(">Appointments<"),
    );
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(html).toMatch(/id="lookup-tab-requests"[^>]*aria-selected="true"/);
  });
});
