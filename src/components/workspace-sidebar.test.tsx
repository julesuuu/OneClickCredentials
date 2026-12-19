import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "./admin-sidebar";
import { AppSidebar } from "./app-sidebar";

const pathname = vi.hoisted(() => ({ current: "/dashboard" }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

vi.mock("@daveyplate/better-auth-ui", () => ({
  RedirectToSignIn: () => null,
  UserButton: ({ trigger, size }: import("react").ComponentProps<
    typeof import("@daveyplate/better-auth-ui").UserButton
  >) => trigger ?? <button data-user-button={size} />,
}));

function renderAppSidebar(readyCount: number, paymentDueCount: number) {
  return renderToStaticMarkup(
    <SidebarProvider>
      <AppSidebar
        canRequest
        readyCount={readyCount}
        paymentDueCount={paymentDueCount}
      />
    </SidebarProvider>,
  );
}

describe("Sidebar legal navigation", () => {
  it("shows a collapsed Legal disclosure in the student sidebar", () => {
    pathname.current = "/dashboard";
    const html = renderAppSidebar(0, 0);

    expect(html).toContain("Legal");
    expect(html).toContain('aria-expanded="false"');
    expect(html.indexOf("Help")).toBeLessThan(html.indexOf("Legal"));
    expect(html).toMatch(/data-sidebar="menu-sub"[^>]*class="[^"]*\bhidden\b/);
  });

  it("expands student legal links with dashboard-prefixed routes", () => {
    pathname.current = "/dashboard/privacy-policy";
    const html = renderAppSidebar(0, 0);
    pathname.current = "/dashboard";

    expect(html).toContain('data-sidebar="menu-sub"');
    expect(html).toContain('href="/dashboard/privacy-policy"');
    expect(html).toContain('href="/dashboard/terms-of-service"');
    expect(html).toContain('href="/dashboard/data-protection"');
    expect(html).toContain('href="/dashboard/cookies"');
  });

  it("expands admin legal links with admin-prefixed routes", () => {
    pathname.current = "/admin/data-protection";
    const html = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={0} todaysAppointmentsCount={0} />
      </SidebarProvider>,
    );
    pathname.current = "/dashboard";

    expect(html).toContain("Legal");
    expect(html).toContain('data-sidebar="menu-sub"');
    expect(html).toContain('href="/admin/privacy-policy"');
    expect(html).toContain('href="/admin/terms-of-service"');
    expect(html).toContain('href="/admin/data-protection"');
    expect(html).toContain('href="/admin/cookies"');
    expect(html.indexOf("Pickup dates")).toBeLessThan(html.indexOf("Legal"));
  });
});

describe("Sidebar account footer", () => {
  it("uses the native full profile in both sidebar footers", () => {
    const studentHtml = renderAppSidebar(0, 0);
    const adminHtml = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={0} todaysAppointmentsCount={0} />
      </SidebarProvider>,
    );

    for (const html of [studentHtml, adminHtml]) {
      expect(html).toMatch(/data-sidebar="footer"[^>]*><button data-user-button="default"/);
    }
  });

  it("uses the native avatar in the collapsed sidebar", () => {
    const html = renderToStaticMarkup(
      <SidebarProvider defaultOpen={false}>
        <AppSidebar canRequest readyCount={0} paymentDueCount={0} />
      </SidebarProvider>,
    );
    expect(html).toContain('data-user-button="icon"');
  });
});

describe("Sidebar mobile layout", () => {
  it("reserves space for the drawer close control and wraps navigation labels", () => {
    const html = renderAppSidebar(0, 0);

    expect(html).toContain("pr-14 md:pr-2");
    expect(html).toContain("h-auto min-h-11 whitespace-normal");
    expect(html).toContain("md:h-8");
    expect(html).toContain("whitespace-normal");
  });
});

describe("Transactions sidebar status counts", () => {
  it("styles positive student and admin counts as themed badges", () => {
    const studentHtml = renderAppSidebar(3, 0);
    const adminHtml = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={6} todaysAppointmentsCount={2} />
      </SidebarProvider>,
    );

    expect(studentHtml).toContain("bg-orange-500 text-white");
    expect(studentHtml).toContain("lucide-layout-dashboard h-4 w-4 shrink-0 text-orange-500");
    expect(studentHtml).not.toContain("lucide-credit-card h-4 w-4 shrink-0 text-orange-500");
    expect(adminHtml).toContain("bg-orange-500 text-white");
  });

  it("keeps admin counts as centered numeric-only badges", () => {
    pathname.current = "/admin/requests";
    const html = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={6} todaysAppointmentsCount={2} />
      </SidebarProvider>,
    );
    pathname.current = "/dashboard";

    expect(html).toContain(">6</div>");
    expect(html).not.toContain(">6 pending</div>");
    expect(html).toContain(">2</div>");
    expect(html).not.toContain(">2 today</div>");
    expect(html).toContain("absolute top-1/2 right-1");
    expect(html).toContain("rounded-full");
    expect(html).toContain("bg-orange-500 text-white");
    expect(html).toContain("lucide-clipboard-list h-4 w-4 shrink-0 text-orange-500");
  });

  it("shows a numeric-only ready count and exposes its accessible meaning", () => {
    pathname.current = "/dashboard/transactions";
    const html = renderAppSidebar(3, 0);
    pathname.current = "/dashboard";

    expect(html).toContain(">3</div>");
    expect(html).not.toContain(">3 ready</div>");
    expect(html).toContain(
      'role="img" aria-label="3 requests ready for pickup"',
    );
    expect(html).toContain("text-orange-500");
    expect(html).toContain("bg-orange-500 text-white");
    expect(html).not.toContain("payments due");
  });

  it("caps the visible ready count without capping its accessible count", () => {
    const html = renderAppSidebar(120, 0);

    expect(html).toContain(">99+</div>");
    expect(html).not.toContain(">99+ ready</div>");
    expect(html).toContain(
      'role="img" aria-label="120 requests ready for pickup"',
    );
  });

  it("omits zero counts and shows a positive payment-due count", () => {
    const zeroCounts = renderAppSidebar(0, 0);
    const paymentDue = renderAppSidebar(0, 2);

    expect(zeroCounts).not.toContain('data-sidebar="menu-badge"');
    expect(zeroCounts).not.toContain("payments due");
    expect(paymentDue).not.toContain('data-sidebar="menu-badge"');
    expect(paymentDue).toContain("2 payments due");
  });
});
