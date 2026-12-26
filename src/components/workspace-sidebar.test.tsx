import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "./admin-sidebar";
import { AppSidebar } from "./app-sidebar";

const pathname = vi.hoisted(() => ({ current: "/dashboard" }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null }) },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

vi.mock("@daveyplate/better-auth-ui/workspace", () => ({
  RedirectToSignIn: () => null,
  UserButton: ({ trigger, size, disableDefaultLinks, "aria-label": label }: import("react").ComponentProps<
    typeof import("@daveyplate/better-auth-ui").UserButton
  >) => trigger ?? (
    <button
      data-user-button={size}
      aria-label={label}
      data-disable-default-links={String(disableDefaultLinks ?? false)}
    />
  ),
}));

function renderAppSidebar(transactionCount = 0) {
  return renderToStaticMarkup(
    <SidebarProvider>
      <AppSidebar canRequest transactionCount={transactionCount} />
    </SidebarProvider>,
  );
}

describe("Sidebar legal navigation", () => {
  it("shows a collapsed Legal disclosure in the student sidebar", () => {
    pathname.current = "/dashboard";
    const html = renderAppSidebar();

    expect(html).toContain("Legal");
    expect(html).toContain('aria-expanded="false"');
    expect(html.indexOf("Help")).toBeLessThan(html.indexOf("Legal"));
    expect(html).toMatch(/data-sidebar="menu-sub"[^>]*class="[^"]*\bhidden\b/);
  });

  it("expands student legal links with dashboard-prefixed routes", () => {
    pathname.current = "/dashboard/privacy-policy";
    const html = renderAppSidebar();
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
        <AdminSidebar pendingRequestsCount={0} pendingPaymentsCount={0} todaysAppointmentsCount={0} />
      </SidebarProvider>,
    );
    pathname.current = "/dashboard";

    expect(html).toContain("Legal");
    expect(html).toContain('data-sidebar="menu-sub"');
    expect(html).toContain('href="/admin/privacy-policy"');
    expect(html).toContain('href="/admin/terms-of-service"');
    expect(html).toContain('href="/admin/data-protection"');
    expect(html).toContain('href="/admin/cookies"');
    expect(html).toContain("Payments");
    expect(html).not.toContain('data-sidebar="menu-badge"');
    expect(html).toContain("Documents");
    expect(html).toContain("Availability");
    expect(html.indexOf("Availability")).toBeLessThan(html.indexOf("Legal"));
  });
});

describe("Sidebar account footer", () => {
  it("labels the sidebar and loading account button without repeating the logo", () => {
    const html = renderAppSidebar();
    expect(html).toContain('role="complementary"');
    expect(html).toContain('aria-label="Account menu"');
    expect(html).toContain('aria-label="OneClick Credentials dashboard"');
    expect(html).not.toContain('alt="OneClick Credentials"');
  });

  it("uses the native full profile in both sidebar footers", () => {
    const studentHtml = renderAppSidebar();
    const adminHtml = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={0} pendingPaymentsCount={0} todaysAppointmentsCount={0} />
      </SidebarProvider>,
    );

    for (const html of [studentHtml, adminHtml]) {
      expect(html).toMatch(/data-sidebar="footer"[^>]*><button data-user-button="default"/);
    }
  });

  it("uses the native avatar in the collapsed sidebar", () => {
    const html = renderToStaticMarkup(
      <SidebarProvider defaultOpen={false}>
        <AppSidebar canRequest transactionCount={0} />
      </SidebarProvider>,
    );
    expect(html).toContain('data-user-button="icon"');
  });

  it("disables default account links only in the student sidebar", () => {
    const studentHtml = renderAppSidebar();
    const adminHtml = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={0} pendingPaymentsCount={0} todaysAppointmentsCount={0} />
      </SidebarProvider>,
    );

    expect(studentHtml).toContain('data-disable-default-links="true"');
    expect(adminHtml).toContain('data-disable-default-links="false"');
  });
});

describe("Sidebar mobile layout", () => {
  it("reserves space for the drawer close control and wraps navigation labels", () => {
    const html = renderAppSidebar();

    expect(html).toContain("pr-14 md:pr-2");
    expect(html).toContain("h-auto min-h-11 whitespace-normal");
    expect(html).toContain("md:h-8");
    expect(html).toContain("whitespace-normal");
  });
});

describe("Transactions sidebar status counts", () => {
  it("styles positive student and admin counts as themed badges", () => {
    const studentHtml = renderAppSidebar(3);
    const adminHtml = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={6} pendingPaymentsCount={1} todaysAppointmentsCount={2} />
      </SidebarProvider>,
    );

    expect(studentHtml).toContain("bg-orange-100");
    expect(studentHtml).toContain("data-active:bg-sidebar-primary/12");
    expect(studentHtml).toContain('aria-current="page"');
    expect(adminHtml).toContain("bg-orange-100");
    expect(adminHtml).toContain("dark:bg-orange-950");
    expect(adminHtml).toContain('aria-label="1 pending payment"');
    expect(adminHtml).not.toContain("bg-orange-500 text-white");
  });

  it("keeps admin counts as centered numeric-only badges", () => {
    pathname.current = "/admin/requests";
    const html = renderToStaticMarkup(
      <SidebarProvider>
        <AdminSidebar pendingRequestsCount={6} pendingPaymentsCount={5} todaysAppointmentsCount={2} />
      </SidebarProvider>,
    );
    pathname.current = "/dashboard";

    expect(html).toContain(">6</div>");
    expect(html).toContain(">5</div>");
    expect(html).toContain('aria-label="5 pending payments"');
    expect(html).not.toContain(">6 pending</div>");
    expect(html).toContain(">2</div>");
    expect(html).not.toContain(">2 today</div>");
    expect(html).toContain("absolute top-1/2");
    expect(html).toContain("right-2");
    expect(html).toContain("rounded-full");
    expect(html).toContain('aria-label="6 pending requests"');
    expect(html).toContain('aria-label="2 appointments today"');
    expect(html).toContain("data-active:[&amp;&gt;svg]:text-primary-text");
  });

  it("shows a numeric-only Transactions badge with an accessible description", () => {
    pathname.current = "/dashboard/transactions";
    const html = renderAppSidebar(3);
    pathname.current = "/dashboard";

    expect(html).toContain(">3</div>");
    expect(html).toContain(">Request</span>");
    expect(html).toContain(">Transactions</span>");
    expect(html).toContain(
      'role="img" aria-label="3 requests need attention"',
    );
    expect(html).toContain("data-active:bg-sidebar-primary/12");
    expect(html).toContain("bg-orange-100");
    expect(html).not.toContain("payments due");
  });

  it("caps the visible number without capping its accessible count", () => {
    const html = renderAppSidebar(120);

    expect(html).toContain(">99+</div>");
    expect(html).toContain(
      'role="img" aria-label="120 requests need attention"',
    );
  });

  it("uses singular wording for a single request", () => {
    expect(renderAppSidebar(1)).toContain('aria-label="1 request needs attention"');
  });

  it("omits zero counts", () => {
    expect(renderAppSidebar()).not.toContain('data-sidebar="menu-badge"');
  });
});
