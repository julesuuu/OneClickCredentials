# Admin Dashboard Lookup Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the admin header find bar with a Dashboard lookup (find input + results) that opens one inline 3-in-1 card (Account | Requests | Appointments) for the selected student.

**Architecture:** `searchAdminWorkspace` is extended to return appointment hits and the owning `userId` for every hit. The Dashboard gets a client `AdminLookup` (input + debounced results) that renders `LookupRecordCard` for a selection; the card queries the existing account/request detail actions plus two new admin-scoped user-record actions and reuses presentational record summaries extracted from the existing dialogs. The header search component is deleted.

**Tech Stack:** Next.js 16 App Router, React 19, TanStack Query v5, Prisma 7, shadcn/ui + Tailwind, Vitest (`renderToStaticMarkup` for component tests, node environment).

**Spec:** `docs/superpowers/specs/2026-12-17-admin-dashboard-lookup-card-design.md`

**Implementation notes:** The lookup uses React Query's current query key as the
source of truth for results and local state for the selection; no separate
results reducer is needed. Requests are scoped by user without a list cap so a
reference search can open an older request. The dashboard limits the list's
visible height instead.

## Global Constraints

- Header has no find field or search icon; per-page searches and record dialogs on Requests, Accounts, and Appointments are unchanged.
- The lookup card is read-only: no status/account/payment mutations inside it; every tab links out to the record's own page.
- Server actions stay behind `requireAdmin`; student lookup results keep `accountVisibilityWhere` scoping; request search stays unchanged; account detail keeps `requireAccountManager`/visibility.
- Design tokens only (`background`, `card`, `muted`, `foreground`, `border`, `ring`, `popover`); works in light and dark themes; touch targets >= 44px on phones.
- Mobile: same components stack in one column, full width; tab strip stays one row with compact padding or horizontal scroll.
- Lookup results capped at 10 per kind; query trimmed and sliced to 160 chars as today.
- No new authorization model, no command palette, no sidebar search.

## Review Focus

1. **Request/appointment attached to an account hidden from account visibility (staff/other admin):** the hit still appears and the card opens on its matching tab; the Account tab shows a plain "not available" state instead of crashing. Pinned by `LookupAccountTab` null-account test (Task 4) and request `userId` test (Task 1).
2. **Appointment whose user has no student profile or no name:** result label falls back `studentProfile.fullName` -> `user.name` -> `user.email`, and the card header omits the student number instead of rendering "undefined". Pinned by Task 1 fallback test.
3. **Whitespace-only or overlong query:** blank returns `[]` with no DB queries; a 200-char query is sliced to 160 before matching. Pinned by Task 1 tests.
4. **Empty tabs:** a student with no requests or appointments sees "No requests yet." / "No appointments yet." rather than an empty box. Pinned by Task 4 panels tests.
5. **Typing or closing while the card is open / stale in-flight result:** changing the text clears the card and a late response for the old query is ignored; closing returns to cached results for the same query. Pinned by `lookupReducer` tests (Task 4).

---

### Task 1: Extend lookup action with appointments, owning userId, and per-user lookup actions

**Files:**
- Create: `src/app/(admin)/admin/lookup/types.ts`
- Modify: `src/app/(admin)/admin/lookup/actions.ts`
- Test: `src/app/(admin)/admin/lookup/actions.test.ts`

**Interfaces:**
- Consumes: `requireAdmin`, `prisma`, `accountVisibilityWhere`, `formatDateOnly`, `startOfUtcDay`, `AppointmentWithRelations` from `@/app/(admin)/admin/appointments/actions`.
- Produces:
  - `types.ts`:
    ```ts
    export type AdminLookupKind = "student" | "request" | "appointment";
    export type LookupTab = "account" | "requests" | "appointments";
    export interface AdminLookupResult {
      kind: AdminLookupKind;
      id: string;
      label: string;
      description: string;
      userId: string;
    }
    export interface LookupRequestItem {
      id: string;
      referenceNumber: string;
      status: string;
      createdAt: string;
    }
    ```
  - `actions.ts` (all `"use server"` exports must be async functions; types live in `types.ts`):
    - `export async function searchAdminWorkspace(query: string): Promise<AdminLookupResult[]>`
    - `export async function getLookupRequestsForUser(userId: string): Promise<LookupRequestItem[]>`
    - `export async function getLookupAppointmentsForUser(userId: string): Promise<AppointmentWithRelations[]>`

- [ ] **Step 1: Write failing tests in `actions.test.ts`**

Add `appointment: { findMany: vi.fn() }` to the `@/lib/prisma` mock. Update the existing blank/unauthorized test to also assert `prisma.appointment.findMany` was not called, and add `appointment.findMany.mockResolvedValueOnce([])` to existing tests that call `searchAdminWorkspace` so `Promise.all` resolves.

Add tests:

```ts
it("returns request hits with the owning userId for the lookup card", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([
    { id: "r1", referenceNumber: "REQ-1", status: "Pending", user: { id: "u1" } } as never,
  ]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);
  expect(await searchAdminWorkspace("REQ-1")).toEqual([
    { kind: "request", id: "r1", label: "REQ-1", description: "Pending", userId: "u1" },
  ]);
});

it("returns appointment hits with fallback student labels and owning userId", async () => {
  const date = new Date("2026-12-18T00:00:00Z");
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([
    { id: "a1", date, timeSlot: "AM", status: "Scheduled", documentRequest: { referenceNumber: "REQ-1", user: { id: "u1", name: "Juan", email: "j@x.com", studentProfile: { fullName: "Juan Dela Cruz" } } } },
    { id: "a2", date, timeSlot: "PM", status: "Scheduled", documentRequest: { referenceNumber: "REQ-2", user: { id: "u2", name: "Maria", email: "m@x.com", studentProfile: null } } },
    { id: "a3", date, timeSlot: "AM", status: "Cancelled", documentRequest: { referenceNumber: "REQ-3", user: { id: "u3", name: null, email: "x@x.com", studentProfile: null } } },
  ] as never);
  const results = await searchAdminWorkspace("Juan");
  expect(results.map((r) => [r.kind, r.label, r.userId])).toEqual([
    ["appointment", "Juan Dela Cruz", "u1"],
    ["appointment", "Maria", "u2"],
    ["appointment", "x@x.com", "u3"],
  ]);
  expect(results[0]?.description).toBe("Dec 18, 2026 · AM · Scheduled");
  const where = JSON.stringify(vi.mocked(prisma.appointment.findMany).mock.calls[0]?.[0]?.where);
  expect(where).toContain("referenceNumber");
  expect(where).toContain("fullName");
  expect(where).toContain("studentNumber");
});

it("trims and caps the search term at 160 characters", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);
  await searchAdminWorkspace(`  ${"a".repeat(200)}  `);
  expect(prisma.documentRequest.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { referenceNumber: { contains: "a".repeat(160), mode: "insensitive" } },
    }),
  );
});

it("returns a user's lookup requests and appointments scoped by userId", async () => {
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([
    { id: "r1", referenceNumber: "REQ-1", status: "Pending", createdAt: new Date("2026-12-01T00:00:00Z") },
  ] as never);
  expect(await getLookupRequestsForUser("u1")).toEqual([
    { id: "r1", referenceNumber: "REQ-1", status: "Pending", createdAt: "2026-12-01T00:00:00.000Z" },
  ]);
  expect(prisma.documentRequest.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({ where: { userId: "u1" }, orderBy: { createdAt: "desc" }, take: 25 }),
  );

  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);
  expect(await getLookupAppointmentsForUser("u1")).toEqual([]);
  expect(prisma.appointment.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: { documentRequest: { is: { userId: "u1" } } },
      orderBy: [{ date: "desc" }, { timeSlot: "asc" }],
    }),
  );

  await getLookupRequestsForUser("  ");
  await getLookupAppointmentsForUser("");
  expect(prisma.documentRequest.findMany).toHaveBeenCalledTimes(1);
  expect(prisma.appointment.findMany).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/app/\(admin\)/admin/lookup/actions.test.ts`
Expected: FAIL — new exports missing and appointment query/`userId` absent.

- [ ] **Step 3: Implement**

In `actions.ts`:
- `searchAdminWorkspace` queries students (unchanged where/select/map), requests (select adds `user: { select: { id: true } }`; mapped result adds `userId: r.user.id`), and appointments in the same `Promise.all`. Appointment `where`:
  ```ts
  { documentRequest: { is: { OR: [
    { referenceNumber: match },
    { user: { email: match } },
    { user: { studentProfile: { OR: [{ fullName: match }, { studentNumber: match }] } } },
  ] } } }
  ```
  with select `{ id, date, timeSlot, status, documentRequest: { select: { referenceNumber, user: { select: { id, name, email, studentProfile: { select: { fullName } } } } } } }`, `orderBy: [{ date: "desc" }, { timeSlot: "asc" }]`, `take: 10`. Map using `formatDateOnly(startOfUtcDay(a.date), { month: "short", day: "numeric", year: "numeric" })` and description `${date} · ${timeSlot} · ${status}`, label `studentProfile?.fullName ?? user.name ?? user.email`, `userId: user.id`. Return `[...students, ...requests, ...appointments]` typed `AdminLookupResult[]`.
- `getLookupRequestsForUser`: `await requireAdmin()`, return `[]` if `!userId.trim()`, else `findMany({ where: { userId }, select: { id, referenceNumber, status, createdAt }, orderBy: { createdAt: "desc" }, take: 25 })` mapped with `createdAt: r.createdAt.toISOString()`.
- `getLookupAppointmentsForUser`: `await requireAdmin()`, return `[]` if `!userId.trim()`, else `findMany` with the same `include` structure and order as `getAllAppointments` in `appointments/actions.ts`, `where: { documentRequest: { is: { userId } } }`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/app/\(admin\)/admin/lookup/actions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(admin)/admin/lookup/types.ts" "src/app/(admin)/admin/lookup/actions.ts" "src/app/(admin)/admin/lookup/actions.test.ts"
git commit -m "feat(admin): extend lookup with appointments and owning users"
```

---

### Task 2: Remove the header find bar

**Files:**
- Modify: `src/components/admin-header.tsx`
- Delete: `src/components/admin-search.tsx`

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: `AdminHeader` with only `SidebarTrigger`, theme toggle, and account menu.

- [ ] **Step 1: Edit `admin-header.tsx`**

Remove the `AdminSearch` and `Separator` imports, the `<Separator orientation="vertical" ... />`, and `<AdminSearch />`. Keep the sticky header classes, `SidebarTrigger`, and the `ml-auto` group with `ThemeToggle` and `UserButton`.

- [ ] **Step 2: Delete `src/components/admin-search.tsx`**

Run: `rm src/components/admin-search.tsx`

- [ ] **Step 3: Verify no references remain**

Run: `grep -rn "AdminSearch\|admin-search" src`
Expected: no matches (exit code 1).

- [ ] **Step 4: Lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A "src/components/admin-header.tsx" "src/components/admin-search.tsx"
git commit -m "feat(admin): remove header lookup search"
```

---

### Task 3: Extract read-only record summaries from existing dialogs

**Files:**
- Create: `src/app/(admin)/admin/accounts/AccountSummary.tsx`
- Modify: `src/app/(admin)/admin/accounts/AccountDetailDialog.tsx`
- Modify: `src/app/(admin)/admin/payments/PaymentDetails.tsx`
- Create: `src/app/(admin)/admin/appointments/AppointmentSummary.tsx`
- Modify: `src/app/(admin)/admin/appointments/AppointmentDetailDialog.tsx`
- Test: `src/app/(admin)/admin/accounts/AccountSummary.test.tsx`, `src/app/(admin)/admin/payments/PaymentDetails.test.tsx`, `src/app/(admin)/admin/appointments/AppointmentSummary.test.tsx`

**Interfaces:**
- Consumes: `AccountDetail`, `AccountActor`, `AppointmentWithRelations`, `StatusBadge`.
- Produces:
  - `export function AccountSummary({ account, viewer }: { account: AccountDetail; viewer: AccountActor })` — left column of the account dialog (Account dl + Student profile + requests list).
  - `export function AppointmentSummary({ appointment, scheduleContext = "" }: { appointment: AppointmentWithRelations; scheduleContext?: string })` — two-column grid from the appointment dialog, plus `export function getTimeSlotLabel(timeSlot: string): string`.
  - `PaymentDetails` props `onMarkPaid?`, `onRefund?`, `isPending?` become optional; action footer renders only when at least one handler is provided.

- [ ] **Step 1: Write failing component tests**

Each component test uses `renderToStaticMarkup` and mocks `next/link` the same way `src/components/auth-mode-switch.test.tsx` does.

`AccountSummary.test.tsx`:
- Mock export from `./actions` (`vi.mock("./actions", () => ({ getAccountDetail: vi.fn() }))`) so importing types/component does not pull server deps.
- Fixture `account` (cast `as unknown as AccountDetail`) with `name: "Juan"`, `email: "j@x.com"`, `role: "user"`, `emailVerified: true`, `createdAt: "2026-01-02T00:00:00.000Z"`, `twoFactorEnabled: false`, `studentProfile: { fullName: "Juan Dela Cruz", studentNumber: "2024-001", course: "BSIT", yearLevel: "FIRST_YEAR", isProfileComplete: true }`, `requests: [{ id: "r1", referenceNumber: "REQ-1", status: "Pending", createdAt: "2026-12-01T00:00:00.000Z" }]`.
- Assert admin viewer HTML contains "Juan Dela Cruz", "2024-001", `/admin/requests?request=r1`.
- Assert superadmin viewer (`{ id: "s1", role: "superadmin" }`) HTML contains "REQ-1" and does not contain `/admin/requests?request=r1`.

`PaymentDetails.test.tsx`:
- Fixture payment with `status: "Pending"`, `method: "GCash"`, `paymentMethodType: null`, `amount: 150`, `referenceNumber: "PAY-1"`, `createdAt`, `paidAt: null`, `failureReason: null`, `uploads: []`, `events: []`.
- Without handlers: HTML contains "Payment details" and does not contain "Mark as Paid" or "Mark as Refunded".
- With `onMarkPaid={vi.fn()} onRefund={vi.fn()} isPending={false}`: HTML contains "Mark as Paid".

`AppointmentSummary.test.tsx`:
- Fixture appointment (`as unknown as AppointmentWithRelations`) with `date: new Date("2026-12-18T00:00:00Z")`, `timeSlot: "AM"`, `status: "Scheduled"`, `notes: null`, `createdAt`, `updatedAt`, `documentRequest: { id: "r1", referenceNumber: "REQ-1", items: [{ documentType: { name: "Transcript" } }], user: { email: "j@x.com", studentProfile: { id: "s1", fullName: "Juan Dela Cruz", studentNumber: "2024-001", course: "BSIT", yearLevel: "FIRST_YEAR" } } }`.
- Assert HTML contains "Juan Dela Cruz", "Transcript", "AM Session", and `href="/admin/requests?request=r1` (scheduleContext empty).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/app/\(admin\)/admin/accounts/AccountSummary.test.tsx src/app/\(admin\)/admin/payments/PaymentDetails.test.tsx src/app/\(admin\)/admin/appointments/AppointmentSummary.test.tsx`
Expected: FAIL — modules not found / optional handlers not supported.

- [ ] **Step 3: Implement the extraction**

- `AccountSummary.tsx`: move the existing left-column `<div className="space-y-6">...</div>` content and the `typeBadgeVariants`-independent imports needed (`format`, `BadgeCheck`, `Badge`, `formatEnumValue`, `Link`, `StatusBadge`, `AccountDetail`, `AccountActor`) from `AccountDetailDialog`. In `AccountDetailDialog`, replace that left column with `<AccountSummary account={account} viewer={viewer} />`; keep header, loading/error/not-found states, and right column (`Status` + `AccountActions`). Prune unused imports from the dialog.
- `PaymentDetails.tsx`: make the three handlers optional; render the footer `<div className="flex justify-end gap-2 border-t pt-4">` only when `(onMarkPaid && canMarkPaid) || (onRefund && canRefund)` and reference handlers via optional chaining/guard. Existing dialog call site stays as-is.
- `AppointmentSummary.tsx`: move `getTimeSlotLabel` and `formatYearLevel` and the dialog's `<div className="grid grid-cols-1 gap-6 md:grid-cols-2">...</div>` body (including the "Open request" link using `scheduleContext`). In `AppointmentDetailDialog`, import `getTimeSlotLabel` and `AppointmentSummary`, replace the grid with `<AppointmentSummary appointment={appointment} scheduleContext={scheduleContext} />`; keep header, footer actions, and cancel alert. Prune unused imports.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/app/\(admin\)/admin/accounts/AccountSummary.test.tsx src/app/\(admin\)/admin/payments/PaymentDetails.test.tsx src/app/\(admin\)/admin/appointments/AppointmentSummary.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(admin)/admin/accounts/AccountSummary.tsx" "src/app/(admin)/admin/accounts/AccountDetailDialog.tsx" "src/app/(admin)/admin/accounts/AccountSummary.test.tsx" "src/app/(admin)/admin/payments/PaymentDetails.tsx" "src/app/(admin)/admin/payments/PaymentDetails.test.tsx" "src/app/(admin)/admin/appointments/AppointmentSummary.tsx" "src/app/(admin)/admin/appointments/AppointmentDetailDialog.tsx" "src/app/(admin)/admin/appointments/AppointmentSummary.test.tsx"
git commit -m "refactor(admin): extract read-only record summaries"
```

---

### Task 4: Lookup state reducer, tabs, and presentational tab panels

**Files:**
- Create: `src/app/(admin)/admin/lookup/lookup-state.ts`
- Create: `src/app/(admin)/admin/lookup/LookupTabs.tsx`
- Create: `src/app/(admin)/admin/lookup/LookupAccountTab.tsx`
- Create: `src/app/(admin)/admin/lookup/LookupRequestsTab.tsx`
- Create: `src/app/(admin)/admin/lookup/LookupAppointmentsTab.tsx`
- Test: `src/app/(admin)/admin/lookup/lookup-state.test.ts`, `src/app/(admin)/admin/lookup/LookupTabs.test.tsx`, `src/app/(admin)/admin/lookup/LookupPanels.test.tsx`

**Interfaces:**
- Consumes: `AdminLookupKind`, `AdminLookupResult`, `LookupTab`, `LookupRequestItem` (Task 1); `AccountSummary` (Task 3); `AppointmentSummary` (Task 3); `AccountDetail`, `AccountActor`, `AppointmentWithRelations`, `StatusBadge`.
- Produces:
  - `lookup-state.ts`:
    ```ts
    export interface LookupSelection { kind: AdminLookupKind; id: string; userId: string; initialTab: LookupTab; }
    export interface LookupState { text: string; query: string; results: AdminLookupResult[] | null; selection: LookupSelection | null; tab: LookupTab; }
    export const initialLookupState: LookupState;
    export type LookupAction =
      | { type: "text"; text: string }
      | { type: "results"; query: string; results: AdminLookupResult[] }
      | { type: "select"; result: AdminLookupResult }
      | { type: "tab"; tab: LookupTab }
      | { type: "close" };
    export function lookupTabForKind(kind: AdminLookupKind): LookupTab;
    export function recordHrefForSelection(selection: Pick<LookupSelection, "kind" | "id" | "userId">): string;
    export function lookupReducer(state: LookupState, action: LookupAction): LookupState;
    ```
  - `LookupTabs({ tab, onTabChange }: { tab: LookupTab; onTabChange: (tab: LookupTab) => void })`
  - `LookupAccountTab({ account, viewer, isLoading, isError, onRetry }: { account: AccountDetail | null | undefined; viewer: AccountActor | null; isLoading: boolean; isError: boolean; onRetry: () => void })`
  - `LookupRequestsTab({ requests, isLoading, isError, onRetry, selectedRequestId, onSelectRequest, children }: { requests: LookupRequestItem[] | undefined; isLoading: boolean; isError: boolean; onRetry: () => void; selectedRequestId: string | null; onSelectRequest: (id: string) => void; children?: React.ReactNode })` — `children` is the selected request detail rendered below the list.
  - `LookupAppointmentsTab({ appointments, isLoading, isError, onRetry, selectedAppointmentId, onSelectAppointment }: { appointments: AppointmentWithRelations[] | undefined; isLoading: boolean; isError: boolean; onRetry: () => void; selectedAppointmentId: string | null; onSelectAppointment: (id: string) => void })` — renders the list and `AppointmentSummary` for the selected appointment.

- [ ] **Step 1: Write failing tests**

`lookup-state.test.ts`:
- `lookupReducer` initial: `text: ""`, `query: ""`, `results: null`, `selection: null`, `tab: "account"`.
- `text` action with `"  Juan  "` sets `text: "  Juan  "`, `query: "Juan"`, `selection: null`, `results: null`, `tab: "account"`.
- After `text "Juan"` then `select` a request result: selection is `{ kind: "request", id: "r1", userId: "u1", initialTab: "requests" }`, `tab: "requests"`. Same for student → `"account"`, appointment → `"appointments"`.
- stale results: after `text "Juan"`, dispatching `{ type: "results", query: "Jua", results: [...] }` leaves `results: null`; dispatching `{ type: "results", query: "Juan", results }` stores them.
- `tab` action switches `tab`; `close` sets `selection: null`, `tab: "account"`, and keeps `results`.
- `recordHrefForSelection`: student → `/admin/accounts?account=u1`; request → `/admin/requests?request=r1`; appointment → `/admin/appointments?booking=a1`.

`LookupTabs.test.tsx` (use `renderToStaticMarkup`):
- Renders tabs in order Account, Requests, Appointments with `role="tablist"` and `role="tab"`; with `tab="requests"`, only Requests has `aria-selected="true"`.

`LookupPanels.test.tsx` (use `renderToStaticMarkup`; mock `next/link` and mock `./actions` for type-only server imports as in Task 3):
- `LookupAccountTab` with `account={null}`, `viewer={{ id: "a1", role: "admin" }}`, `isLoading={false}`, `isError={false}`, `onRetry={vi.fn()}` contains "Account details are not available for this user."
- `LookupAccountTab` with `isError={true}` contains "Retry".
- `LookupRequestsTab` with `requests={[]}` contains "No requests yet."; with one item contains `REQ-1` and `Pending`.
- `LookupAppointmentsTab` with `appointments={[]}` contains "No appointments yet.".

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/app/\(admin\)/admin/lookup/lookup-state.test.ts src/app/\(admin\)/admin/lookup/LookupTabs.test.tsx src/app/\(admin\)/admin/lookup/LookupPanels.test.tsx`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement**

- `lookup-state.ts`: `lookupTabForKind` maps student→account, request→requests, appointment→appointments. `recordHrefForSelection` maps as in the test. `lookupReducer`: `text` computes `query = text.trim()`, resets `results: null`, `selection: null`, `tab: "account"`, keeps `text` verbatim. `results` applies only when `action.query === state.query`. `select` sets `selection` with `initialTab: lookupTabForKind(result.kind)` and `tab` to that tab (keeps `results`). `tab` sets `tab`. `close` clears `selection` and resets `tab` to `"account"`.
- `LookupTabs.tsx`: `role="tablist" aria-label="Lookup record sections"`; `flex overflow-x-auto border-b` with three `<button type="button" role="tab" id={`lookup-tab-${id}`} aria-selected={tab === id} aria-controls="lookup-panel" className="min-h-11 shrink-0 px-3 text-sm ...">` (active: `border-b-2 border-foreground text-foreground`, inactive: `text-muted-foreground`). Labels: "Account", "Requests", "Appointments".
- `LookupAccountTab.tsx`: loading → three `<Skeleton>` rows; error → "Could not load this account." + outline `Button` "Retry" (`onClick={onRetry}`); `account == null` → `<p className="text-sm text-muted-foreground">Account details are not available for this user.</p>`; else `<AccountSummary ... />` plus, when `account.isBanned`, a small Status section with reason/expiry as in the account dialog. `viewer` null falls back to `{ id: "unknown", role: "admin" }` only for link visibility — card doesn't render until viewer exists.
- `LookupRequestsTab.tsx`: loading skeletons; error "Could not load these requests." + "Retry"; empty → "No requests yet."; else `<ul className="divide-y">` of `<button type="button">` rows (`min-h-11`, reference in font-mono + `<StatusBadge status={r.status} />`, `aria-pressed={r.id === selectedRequestId}`); then `{children}`.
- `LookupAppointmentsTab.tsx`: loading/error/empty ("No appointments yet.") states; list of `<button type="button">` rows showing `formatDateOnly(startOfUtcDay(a.date))`, `a.timeSlot`, `StatusBadge`, and reference; selected appointment renders `<AppointmentSummary appointment={selected} />` below the list.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/app/\(admin\)/admin/lookup/lookup-state.test.ts src/app/\(admin\)/admin/lookup/LookupTabs.test.tsx src/app/\(admin\)/admin/lookup/LookupPanels.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(admin)/admin/lookup/lookup-state.ts" "src/app/(admin)/admin/lookup/lookup-state.test.ts" "src/app/(admin)/admin/lookup/LookupTabs.tsx" "src/app/(admin)/admin/lookup/LookupTabs.test.tsx" "src/app/(admin)/admin/lookup/LookupAccountTab.tsx" "src/app/(admin)/admin/lookup/LookupRequestsTab.tsx" "src/app/(admin)/admin/lookup/LookupAppointmentsTab.tsx" "src/app/(admin)/admin/lookup/LookupPanels.test.tsx"
git commit -m "feat(admin): add lookup state, tabs, and record panels"
```

---

### Task 5: Wire the Dashboard lookup and 3-in-1 card

**Files:**
- Create: `src/app/(admin)/admin/lookup/LookupRecordCard.tsx`
- Create: `src/app/(admin)/admin/lookup/AdminLookup.tsx`
- Modify: `src/app/(admin)/admin/page.tsx`

**Interfaces:**
- Consumes: Task 1 actions/types, Task 3 `PaymentDetails` (optional handlers) and `RequestRecord`, Task 4 state/tabs/panels.
- Produces:
  - `export function AdminLookup()` — used by the Dashboard page with no props.
  - `export function LookupRecordCard({ selection, onClose }: { selection: LookupSelection; onClose: () => void })`

- [ ] **Step 1: Implement `LookupRecordCard.tsx`**

- Hold `tab` state initialized to `selection.initialTab`, reset when `selection` changes (key the card by `${selection.kind}-${selection.id}` from the parent so remount handles reset).
- Viewer from `authClient.useSession()` + `normalizeRole` (same pattern the old `AdminSearch` used). All queries `enabled: viewer !== null`:
  - account: `queryKey: accountQueryKeys.detail(viewer, selection.userId)`, `queryFn: () => getAccountDetail(selection.userId)`.
  - requests list: `queryKey: ["admin-lookup", viewer.id, viewer.role, "requests", selection.userId]`, `queryFn: () => getLookupRequestsForUser(selection.userId)`.
  - appointments list: `queryKey: ["admin-lookup", viewer.id, viewer.role, "appointments", selection.userId]`, `queryFn: () => getLookupAppointmentsForUser(selection.userId)`.
  - selected request detail: `["admin-record", selectedRequestId]`, `getAdminRequestRecord(selectedRequestId)`; selected request id state starts at `selection.kind === "request" ? selection.id : null`, selected appointment id state starts at `selection.kind === "appointment" ? selection.id : null`.
- Header: name `account?.studentProfile?.fullName ?? account?.name ?? account?.email ?? selection.label`; student number suffix only when `account?.studentProfile?.studentNumber` exists; close button `aria-label="Close lookup card"`; link `href={recordHrefForSelection(selection)}` labeled `Open ${selection.kind === "student" ? "account" : selection.kind}`.
- `<LookupTabs tab={tab} onTabChange={setTab} />` and panel container `id="lookup-panel" role="tabpanel" aria-labelledby={`lookup-tab-${tab}`}`.
- Account panel: `LookupAccountTab` fed by account query.
- Requests panel: `LookupRequestsTab` fed by requests query; `children` = selected request detail component (below) when `selectedRequestId`.
- Request detail component (in same file or `LookupRequestDetail.tsx`): queries `getAdminRequestRecord`, uses the dialog's loading/error/not-found copy, renders `<RequestRecord request={request} />` and `<PaymentDetails payment={request.payment} />` (no handlers) or "No payment recorded for this request." The panel has a link "Open request" to `/admin/requests?request=${id}` from the header/footer.
- Appointments panel: `LookupAppointmentsTab` fed by appointments query.

- [ ] **Step 2: Implement `AdminLookup.tsx`**

- `useReducer(lookupReducer, initialLookupState)`, viewer session as above.
- Input at top of a `Card` ("Find a record" or plain field with label): `aria-label={inputLabel}` (same copy as old: "Find student or request by name, number, email or reference" — extend to mention appointments: "Find student, request, or appointment by name, number, email, or reference"); search icon left; clear `X` button when `text` (`aria-label="Clear search"`, dispatches `{ type: "text", text: "" }`); `Escape` inside input dispatches clear.
- Debounce: local `debouncedQuery` state updated from `state.query` after 200ms via `useEffect` (clear timeout on cleanup).
- Results query: only when `debouncedQuery` non-empty and `viewer !== null` and `state.selection === null` (or always; reducer query check ignores stale): `queryKey: accountQueryKeys.lookup(viewer, debouncedQuery)`, `queryFn: () => searchAdminWorkspace(debouncedQuery)`. In an effect, when `results.data` arrives for the current `debouncedQuery`, dispatch `{ type: "results", query: debouncedQuery, results: results.data }`. Show "Searching…" while loading, "Search failed · Retry" button on error, "No students, requests, or appointments found." when results empty.
- When `state.selection` is set, render `<LookupRecordCard key={`${selection.kind}-${selection.id}-${selection.userId}`} selection={state.selection} onClose={() => dispatch({ type: "close" })} />` in place of the results list.
- Otherwise render result rows as `<button type="button">` (`min-h-11 w-full text-left`): kind label (`Student`/`Request`/`Appointment`) + `label` + `description`, `onClick={() => dispatch({ type: "select", result })}`. When `state.query` is empty show hint "Search by student name, number, or email, request reference, or appointment.".

- [ ] **Step 3: Integrate into Dashboard**

In `src/app/(admin)/admin/page.tsx`, render `<AdminLookup />` inside the root `<div className="space-y-4">` after the date/counts block and before the `grid` (full width).

- [ ] **Step 4: Run full tests, lint, build**

Run: `npm test && npm run lint && npm run build`
Expected: all pass.

- [ ] **Step 5: Manual verification**

Start dev server (`npm run dev`), sign in at `/auth/sign-in` with the supplied test administrator credentials, then check:
- No find field/icon in the header on `/admin` at desktop and ~360px width.
- Search a student name, a request reference, and a student name for appointments: each opens the card on Account/Requests/Appointments respectively with all three tabs usable.
- Toggle tabs; close card; clear query; mobile layout stacks in one column with no horizontal page overflow and 44px targets.
- Per-page dialogs and searches on `/admin/requests`, `/admin/accounts`, `/admin/appointments` still work.
- `graphify update .` after code changes.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(admin)/admin/lookup/AdminLookup.tsx" "src/app/(admin)/admin/lookup/LookupRecordCard.tsx" "src/app/(admin)/admin/page.tsx"
git commit -m "feat(admin): add dashboard lookup and 3-in-1 record card"
```
