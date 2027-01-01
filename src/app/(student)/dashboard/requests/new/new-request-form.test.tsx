import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { createReview, NewRequestForm } from "./NewRequestForm";
import { clearDrafts, readDraft, writeDraft } from "./draft";
import { confirmRequest, lookupConfirmation } from "../actions";
import { PaymentChoices, paymentGuidance } from './PaymentChoices';

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("../actions", () => ({
  confirmRequest: vi.fn(),
  lookupConfirmation: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "student" } } }) },
}));

const { toastWarning } = vi.hoisted(() => ({ toastWarning: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { warning: toastWarning, error: vi.fn(), success: vi.fn() },
}));

const documents = [
  { id: "1", name: "Diploma", price: 300, description: null },
  { id: "2", name: "Transcript", price: 500, description: null },
];

function renderForm(blocked: string[]) {
  return renderToStaticMarkup(
    <NewRequestForm
      studentId="student"
      documentTypes={documents}
      blockedDocumentTypeIds={blocked}
    />,
  );
}

it("directs students to their transactions when every document is already requested", () => {
  const html = renderForm(["1", "2"]);
  expect(html).toContain("already have active requests");
  expect(html).toContain('href="/dashboard/transactions"');
  expect(html).not.toContain("Continue to payment");
  expect(html).not.toContain("Select one or more");
});

it("keeps selection available when only some current documents are blocked", () => {
  const html = renderForm(["1", "retired"]);
  expect(html).toContain("Continue to payment");
  expect(html).toContain("Already active in another request");
  expect(html).toContain("Transcript");
});

afterEach(() => {
  clearDrafts();
  vi.resetAllMocks();
});

const navigate = vi.fn();
const saved = {
  requestId: "req",
  checkoutUrl: null,
  nextStep: "payment" as const,
};

const refresh = vi.fn();

function start() {
  const review = createReview("student", navigate, refresh);
  review.restore(["1", "2"]);
  review.toggle("1");
  review.proceed();
  review.choose("GCASH");
  return review;
}

it("restores once across Strict Mode resubscription and fresh server props", async () => {
  writeDraft("student", { documentIds: ["2"], submitToken: "refresh" });
  vi.mocked(lookupConfirmation).mockResolvedValue(null);
  const review = createReview("student", navigate);
  const unsubscribe = review.subscribe(vi.fn());
  const first = review.restore(["1", "2"]);
  unsubscribe();
  const cleanup = review.subscribe(vi.fn());
  await review.restore(["1", "2"]);
  await first;
  expect(review.snapshot().checking).toBe(false);
  review.proceed();
  review.choose("CASH");
  await review.restore(["1", "2"]);
  expect(lookupConfirmation).toHaveBeenCalledTimes(1);
  expect(review.snapshot()).toMatchObject({
    reviewing: true,
    channel: "CASH",
    draft: { documentIds: ["2"] },
  });
  cleanup();
});

it("a detached lookup cannot clear the token or strand a reconnected form", async () => {
  writeDraft("student", { documentIds: ["2"], submitToken: "refresh" });
  vi.mocked(lookupConfirmation).mockResolvedValue(saved);
  const review = createReview("student", navigate);
  const unsubscribe = review.subscribe(vi.fn());
  const pending = review.restore(["2"]);
  unsubscribe();
  await pending;
  expect(readDraft("student")?.submitToken).toBe("refresh");
  expect(navigate).not.toHaveBeenCalled();
  const cleanup = review.subscribe(vi.fn());
  await review.restore(["2"]);
  expect(review.snapshot().checking).toBe(false);
  expect(navigate).toHaveBeenCalledOnce();
  cleanup();
});

it("fresh action props cannot reset a new draft or an updated quote", async () => {
  const review = start();
  vi.mocked(confirmRequest).mockResolvedValue({ review: { "1": 450 } });
  await review.confirm(documents);
  await review.restore(["1", "2"]);
  expect(lookupConfirmation).not.toHaveBeenCalled();
  expect(review.snapshot()).toMatchObject({
    reviewing: true,
    prices: { "1": 450 },
  });
});

it.each([
  { inactive: ["1"], overlap: [], reason: /unavailable/i },
  { inactive: [], overlap: ["1"], reason: /active request/i },
])(
  "explains and removes a rejected document during review: %j",
  async ({ inactive, overlap, reason }) => {
    const review = start();
    review.edit();
    review.toggle("2");
    review.proceed();
    review.choose("GCASH");
    vi.mocked(confirmRequest).mockResolvedValue({
      rejected: "documents",
      inactive,
      overlap,
    });
    await review.confirm(documents);
    await review.restore(["1", "2"]);
    expect(review.snapshot()).toMatchObject({
      reviewing: false,
      uncertain: false,
      channel: null,
      retry: null,
    });
    expect(review.snapshot().message).toContain("Diploma");
    expect(review.snapshot().message).toMatch(reason);
    expect(refresh).toHaveBeenCalledTimes(1);
    review.toggle("1");
    expect(readDraft("student")?.documentIds).toEqual(["2"]);
    review.toggle("2");
    expect(readDraft("student")).toBeNull();
    expect(lookupConfirmation).not.toHaveBeenCalled();
  },
);

it("clears a fully unavailable draft without offering an uncertain retry", async () => {
  const review = start();
  vi.mocked(confirmRequest).mockResolvedValue({
    rejected: "documents",
    inactive: ["1"],
    overlap: [],
  });
  await review.confirm(documents);
  expect(readDraft("student")).toBeNull();
  expect(review.snapshot()).toMatchObject({
    draft: null,
    uncertain: false,
    reviewing: false,
  });
  expect(review.snapshot().message).toContain("Diploma");
});

it("review, edit and selection", () => {
  const review = start();
  expect(review.snapshot().reviewing).toBe(true);
  review.edit();
  review.toggle("2");
  expect(readDraft("student")?.documentIds).toEqual(["1", "2"]);
  expect(review.snapshot().reviewing).toBe(false);
  expect(confirmRequest).not.toHaveBeenCalled();
});

it("discarded selection cannot be restored", () => {
  const review = start();
  review.discard();
  expect(readDraft("student")).toBeNull();
  expect(review.snapshot().draft).toBeNull();
  expect(confirmRequest).not.toHaveBeenCalled();
});

it("reconciles a document that disappears after initialization without repeating the lookup", async () => {
  writeDraft("student", {
    documentIds: ["1", "2"],
    submitToken: "token-12",
  });
  vi.mocked(lookupConfirmation).mockResolvedValue(null);
  const review = createReview("student", navigate);
  await review.restore(["1", "2"]);
  expect(lookupConfirmation).toHaveBeenCalledTimes(1);
  review.proceed();
  review.choose("GCASH");
  // Fresh array identities with unchanged contents must not reset the review.
  review.reconcile(["1", "2"]);
  expect(review.snapshot()).toMatchObject({
    reviewing: true,
    channel: "GCASH",
    draft: { documentIds: ["1", "2"], submitToken: "token-12" },
  });
  // Document "1" disappears from the refreshed catalog.
  review.reconcile(["2"]);
  expect(lookupConfirmation).toHaveBeenCalledTimes(1);
  expect(review.snapshot()).toMatchObject({
    reviewing: false,
    channel: null,
    uncertain: false,
    draft: { documentIds: ["2"], submitToken: "token-12" },
  });
  expect(review.snapshot().message).toMatch(/unavailable/);
  expect(readDraft("student")).toEqual({
    documentIds: ["2"],
    submitToken: "token-12",
  });
  // Confirmation stays blocked until the student reviews the remaining
  // selection and chooses a payment method again.
  await review.confirm(documents);
  expect(confirmRequest).not.toHaveBeenCalled();
  review.proceed();
  review.choose("CASH");
  vi.mocked(confirmRequest).mockResolvedValue({
    ...saved,
    nextStep: "appointment",
  });
  await review.confirm(documents);
  expect(confirmRequest).toHaveBeenCalledWith(
    expect.objectContaining({
      documentIds: ["2"],
      prices: { "2": 500 },
      channel: "CASH",
    }),
  );
  expect(readDraft("student")).toBeNull();
});

it("keeps a disappeared sole selection unconfirmable until a valid new selection", async () => {
  const review = start();
  review.reconcile(["2"]);
  expect(review.snapshot()).toMatchObject({
    draft: null,
    reviewing: false,
    channel: null,
    uncertain: false,
  });
  expect(review.snapshot().message).toMatch(/unavailable/);
  expect(readDraft("student")).toBeNull();
  await review.confirm(documents);
  review.proceed();
  expect(confirmRequest).not.toHaveBeenCalled();
  expect(review.snapshot().reviewing).toBe(false);
  review.toggle("2");
  review.proceed();
  review.choose("GCASH");
  vi.mocked(confirmRequest).mockResolvedValue({
    ...saved,
    nextStep: "appointment",
  });
  await review.confirm(documents);
  expect(confirmRequest).toHaveBeenCalledWith(
    expect.objectContaining({ documentIds: ["2"], prices: { "2": 500 } }),
  );
});

it("a later restore reconciles changed catalog contents without a second lookup", async () => {
  writeDraft("student", {
    documentIds: ["1", "2"],
    submitToken: "token-12",
  });
  vi.mocked(lookupConfirmation).mockResolvedValue(null);
  const review = createReview("student", navigate);
  await review.restore(["1", "2"]);
  await review.restore(["2"]);
  expect(lookupConfirmation).toHaveBeenCalledTimes(1);
  expect(review.snapshot().draft).toEqual({
    documentIds: ["2"],
    submitToken: "token-12",
  });
  expect(review.snapshot().message).toMatch(/unavailable/);
  expect(readDraft("student")?.documentIds).toEqual(["2"]);
});

it("catalog reconciliation leaves an uncertain confirmation untouched", async () => {
  vi.mocked(lookupConfirmation).mockResolvedValue(null);
  const review = createReview("student", navigate);
  await review.restore(["1", "2"]);
  review.toggle("1");
  review.toggle("2");
  review.proceed();
  review.choose("GCASH");
  const draft = readDraft("student");
  vi.mocked(confirmRequest).mockRejectedValue(new Error("lost"));
  await review.confirm(documents);
  const uncertain = review.snapshot();
  expect(uncertain.uncertain).toBe(true);
  expect(uncertain.retry?.documentIds).toEqual(["1", "2"]);
  review.reconcile(["2"]);
  expect(review.snapshot()).toMatchObject({
    uncertain: true,
    retry: uncertain.retry,
    draft: { documentIds: ["1", "2"] },
  });
  expect(review.snapshot().message).toMatch(/may have been saved/i);
  expect(readDraft("student")).toEqual(draft);
  expect(lookupConfirmation).not.toHaveBeenCalled();
  // Only an explicit negative status check unlocks editing, and it filters
  // against the current catalog at that point.
  await review.restore(["2"], "check");
  expect(lookupConfirmation).toHaveBeenCalledTimes(1);
  expect(review.snapshot()).toMatchObject({
    uncertain: false,
    retry: null,
    draft: { documentIds: ["2"] },
  });
  expect(readDraft("student")?.documentIds).toEqual(["2"]);
});

it("applies a catalog change seen during lookup once the draft is restored", async () => {
  writeDraft("student", {
    documentIds: ["1", "2"],
    submitToken: "token-12",
  });
  let resolveLookup!: (value: null) => void;
  vi.mocked(lookupConfirmation).mockReturnValue(
    new Promise<null>((resolve) => {
      resolveLookup = resolve;
    }),
  );
  const review = createReview("student", navigate);
  const pending = review.restore(["1", "2"]);
  review.reconcile(["2"]);
  resolveLookup(null);
  await pending;
  expect(review.snapshot().draft?.documentIds).toEqual(["1", "2"]);
  review.proceed();
  expect(review.snapshot()).toMatchObject({
    reviewing: false,
    draft: { documentIds: ["2"], submitToken: "token-12" },
  });
  expect(review.snapshot().message).toMatch(/unavailable/);
  review.proceed();
  expect(review.snapshot().reviewing).toBe(true);
  expect(lookupConfirmation).toHaveBeenCalledTimes(1);
});

it("explains unavailable selections and removes them", async () => {
  writeDraft("student", { documentIds: ["1", "gone"], submitToken: "token" });
  const review = createReview("student", navigate);
  vi.mocked(lookupConfirmation).mockResolvedValue(null);
  await review.restore(["1"]);
  expect(readDraft("student")?.documentIds).toEqual(["1"]);
  expect(review.snapshot().message).toMatch(/unavailable/);
});

it("refresh resolves a lost confirmation before removing blocked documents", async () => {
  const review = start();
  const draft = readDraft("student");
  vi.mocked(confirmRequest).mockRejectedValue(new Error("network"));
  await review.confirm(documents);
  const refreshed = createReview("student", navigate);
  vi.mocked(lookupConfirmation).mockResolvedValue({
    requestId: "req",
    nextStep: "appointment",
  });
  const pending = refreshed.restore([]);
  expect(readDraft("student")).toEqual(draft);
  await pending;
  expect(lookupConfirmation).toHaveBeenCalledWith({
    expectedStudentId: "student",
    submitToken: draft?.submitToken,
  });
  expect(navigate).toHaveBeenCalledWith(
    "/dashboard/requests/req?step=appointment",
  );
  expect(readDraft("student")).toBeNull();
  expect(confirmRequest).toHaveBeenCalledTimes(1);
});

it("blocks changes after response loss and follows the saved channel on retry", async () => {
  const review = start();
  vi.mocked(confirmRequest)
    .mockRejectedValueOnce(new Error("raw network error"))
    .mockResolvedValue({ ...saved, nextStep: "appointment" });
  await review.confirm(documents);
  expect(review.snapshot().message).toMatch(/may have been saved/i);
  expect(review.snapshot().message).not.toContain("raw network error");
  review.choose("CASH");
  review.edit();
  review.toggle("2");
  review.discard();
  expect(review.snapshot().channel).toBe("GCASH");
  expect(review.snapshot().draft?.documentIds).toEqual(["1"]);
  await review.confirm([{ ...documents[0], price: 700 }]);
  expect(vi.mocked(confirmRequest).mock.calls[1]).toEqual(
    vi.mocked(confirmRequest).mock.calls[0],
  );
  expect(navigate).toHaveBeenCalledWith(
    "/dashboard/requests/req?step=appointment",
  );
});

it("lookup failure preserves the token and only a negative lookup unlocks editing", async () => {
  const review = start();
  const draft = readDraft("student");
  vi.mocked(confirmRequest).mockRejectedValue(new Error("lost"));
  await review.confirm(documents);
  const { message, retry } = review.snapshot();
  vi.mocked(lookupConfirmation)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(null);
  const check = review.restore(['1', '2'], 'check');
  expect(review.snapshot()).toMatchObject({ busy: true, checking: true });
  await check;
  expect(review.snapshot()).toMatchObject({
    busy: false,
    checking: false,
    uncertain: true,
    message,
    retry,
  });
  review.edit();
  review.toggle("2");
  expect(readDraft("student")).toEqual(draft);
  await review.restore(["1", "2"], "check");
  review.toggle("2");
  expect(readDraft("student")?.documentIds).toEqual(["1", "2"]);
});

it("a late response cannot redirect another student or erase their draft", async () => {
  const review = start();
  vi.mocked(confirmRequest).mockResolvedValue({
    ...saved,
    checkoutUrl: "https://checkout.test",
  });
  const pending = review.confirm(documents);
  clearDrafts();
  const other = { documentIds: ["2"], submitToken: "other-token" };
  writeDraft("other", other);
  await pending;
  expect(navigate).not.toHaveBeenCalled();
  expect(readDraft("other")).toEqual(other);
  expect(review.snapshot().savedPath).toBeNull();
});

it("double click launches one checkout", async () => {
  const review = start();
  vi.mocked(confirmRequest).mockResolvedValue({
    ...saved,
    checkoutUrl: "https://checkout.test",
  });
  await Promise.all([review.confirm(documents), review.confirm(documents)]);
  expect(confirmRequest).toHaveBeenCalledTimes(1);
  expect(navigate).toHaveBeenCalledWith("https://checkout.test");
  expect(readDraft("student")).toBeNull();
});

it("changed quote requires another confirmation with updated prices", async () => {
  const review = start();
  vi.mocked(confirmRequest)
    .mockResolvedValueOnce({ review: { "1": 450 } })
    .mockResolvedValue({ ...saved, nextStep: "appointment" });
  await review.confirm(documents);
  expect(review.snapshot().prices).toEqual({ "1": 450 });
  expect(confirmRequest).toHaveBeenCalledTimes(1);
  expect(navigate).not.toHaveBeenCalled();
  review.choose("CASH");
  await review.confirm(documents);
  expect(confirmRequest).toHaveBeenLastCalledWith(
    expect.objectContaining({
      channel: "CASH",
      prices: { "1": 450 },
      documentIds: ["1"],
    }),
  );
  expect(navigate).toHaveBeenCalledWith(
    "/dashboard/requests/req?step=appointment",
  );
});

it("failed handoff opens saved payment and a lost response keeps the token", async () => {
  const review = start();
  const draft = readDraft("student");
  vi.mocked(confirmRequest)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(saved);
  await review.confirm(documents);
  expect(readDraft("student")).toEqual(draft);
  await review.confirm(documents);
  expect(vi.mocked(confirmRequest).mock.calls[1][0]).toEqual({
    ...draft,
    expectedStudentId: "student",
    prices: { "1": 300 },
    channel: "GCASH",
  });
  expect(navigate).toHaveBeenCalledWith(
    "/dashboard/requests/req?step=payment&checkout=failed",
  );
  expect(readDraft("student")).toBeNull();
});

function startEdit(
  items = [{ documentTypeId: "1", unitPrice: 250 }],
  revision = 2,
) {
  return createReview("student", navigate, refresh, {
    requestId: "req",
    revision,
    items,
  });
}

it("prefills a saved edit with its confirmed price and no storage or lookup", async () => {
  const review = startEdit();
  await review.restore(["1", "2"]);
  expect(lookupConfirmation).not.toHaveBeenCalled();
  expect(readDraft("student")).toBeNull();
  expect(review.snapshot()).toMatchObject({
    draft: { documentIds: ["1"] },
    prices: { "1": 250 },
  });
  review.proceed();
  review.choose("CASH");
  vi.mocked(confirmRequest).mockResolvedValue({
    ...saved,
    nextStep: "appointment",
  });
  await review.confirm(documents);
  expect(confirmRequest).toHaveBeenCalledWith({
    documentIds: ["1"],
    submitToken: expect.any(String),
    expectedStudentId: "student",
    channel: "CASH",
    prices: { "1": 250 },
    edit: { requestId: "req", revision: 2 },
  });
  expect(navigate).toHaveBeenCalledWith(
    "/dashboard/requests/req?step=appointment",
  );
  expect(readDraft("student")).toBeNull();
});

it("discard leaves saved items intact", () => {
  writeDraft("student", { documentIds: ["2"], submitToken: "keep" });
  const review = startEdit();
  review.toggle("2");
  review.discard();
  expect(confirmRequest).not.toHaveBeenCalled();
  expect(readDraft("student")).toEqual({
    documentIds: ["2"],
    submitToken: "keep",
  });
  expect(review.snapshot().draft).toBeNull();
  expect(refresh).toHaveBeenCalled();
  expect(navigate).toHaveBeenCalledWith("/dashboard/requests/req?step=details");
});

it("reconfirm retains reference", async () => {
  const review = startEdit(
    [
      { documentTypeId: "1", unitPrice: 250 },
      { documentTypeId: "2", unitPrice: 400 },
    ],
    5,
  );
  review.proceed();
  review.choose("GCASH");
  vi.mocked(confirmRequest).mockResolvedValue({
    requestId: "req",
    checkoutUrl: "https://checkout.test",
    nextStep: "payment",
  });
  await review.confirm(documents);
  expect(confirmRequest).toHaveBeenCalledWith(
    expect.objectContaining({
      edit: { requestId: "req", revision: 5 },
      prices: { "1": 250, "2": 400 },
    }),
  );
  expect(navigate).toHaveBeenCalledWith("https://checkout.test");
  expect(review.snapshot().savedPath).toContain("/dashboard/requests/req?");
});

it("changed edit set shows current fees and reconfirms after review", async () => {
  const review = startEdit();
  review.toggle("2");
  expect(review.snapshot().prices).toEqual({});
  review.proceed();
  review.choose("GCASH");
  vi.mocked(confirmRequest)
    .mockResolvedValueOnce({ review: { "1": 999, "2": 500 } })
    .mockResolvedValue({ ...saved, nextStep: "payment" });
  await review.confirm(documents);
  expect(confirmRequest).toHaveBeenCalledWith(
    expect.objectContaining({ prices: { "1": 300, "2": 500 } }),
  );
  expect(review.snapshot().prices).toEqual({ "1": 999, "2": 500 });
  review.choose("CASH");
  await review.confirm(documents);
  expect(confirmRequest).toHaveBeenLastCalledWith(
    expect.objectContaining({
      channel: "CASH",
      prices: { "1": 999, "2": 500 },
      edit: { requestId: "req", revision: 2 },
    }),
  );
});

it("stale reconfirmation exits the edit and refreshes the saved flow", async () => {
  const review = startEdit();
  review.proceed();
  review.choose("GCASH");
  vi.mocked(confirmRequest).mockResolvedValue({ rejected: "stale" });
  await review.confirm(documents);
  expect(refresh).toHaveBeenCalled();
  expect(navigate).toHaveBeenCalledWith("/dashboard/requests/req?step=details");
  expect(review.snapshot().draft).toBeNull();
  // Exiting edit mode unmounts the form, so the stale notice must surface
  // outside it instead of only living in the discarded message state.
  expect(toastWarning).toHaveBeenCalledWith(
    expect.stringContaining("request has changed"),
  );
});

it("edit reconfirmation with a failed online launch lands on payment", async () => {
  const review = startEdit();
  review.proceed();
  review.choose("GCASH");
  vi.mocked(confirmRequest).mockResolvedValue({
    requestId: "req",
    checkoutUrl: null,
    nextStep: "payment",
  });
  await review.confirm(documents);
  expect(navigate).toHaveBeenCalledWith(
    "/dashboard/requests/req?step=payment&checkout=failed",
  );
});

it("edit documents rejection removes only reported ids in memory", async () => {
  const review = startEdit([
    { documentTypeId: "1", unitPrice: 250 },
    { documentTypeId: "2", unitPrice: 400 },
  ]);
  review.proceed();
  review.choose("GCASH");
  vi.mocked(confirmRequest).mockResolvedValue({
    rejected: "documents",
    inactive: ["1"],
    overlap: [],
  });
  await review.confirm(documents);
  expect(review.snapshot()).toMatchObject({
    draft: { documentIds: ["2"] },
    prices: {},
    reviewing: false,
  });
  expect(review.snapshot().message).toContain("Diploma");
  expect(readDraft("student")).toBeNull();
  expect(refresh).toHaveBeenCalled();
});

it("edit catalog reconciliation is local and never repeats a lookup", async () => {
  const review = startEdit([
    { documentTypeId: "1", unitPrice: 250 },
    { documentTypeId: "2", unitPrice: 400 },
  ]);
  await review.restore(["1", "2"]);
  review.reconcile(["2"]);
  expect(lookupConfirmation).not.toHaveBeenCalled();
  expect(review.snapshot()).toMatchObject({
    draft: { documentIds: ["2"] },
    prices: {},
  });
  expect(review.snapshot().message).toMatch(/unavailable/);
  expect(readDraft("student")).toBeNull();
});

it("lost edit response recovers by lookup with edit identity", async () => {
  const review = startEdit();
  review.proceed();
  review.choose("GCASH");
  vi.mocked(confirmRequest).mockRejectedValue(new Error("lost"));
  await review.confirm(documents);
  expect(review.snapshot().uncertain).toBe(true);
  expect(review.snapshot().retry).toMatchObject({
    edit: { requestId: "req", revision: 2 },
  });
  const token = review.snapshot().retry?.submitToken;
  vi.mocked(lookupConfirmation).mockResolvedValue({
    requestId: "req",
    nextStep: "payment",
  });
  await review.restore(["1", "2"], "check");
  expect(lookupConfirmation).toHaveBeenCalledWith({
    expectedStudentId: "student",
    submitToken: token,
    edit: { requestId: "req", revision: 2 },
  });
  expect(navigate).toHaveBeenCalledWith(
    "/dashboard/requests/req?step=payment",
  );
  expect(readDraft("student")).toBeNull();
});

it("filters unavailable channels", () => {
  const choices = (amount: number) =>
    renderToStaticMarkup(
      <PaymentChoices amount={amount} value={null} onChange={vi.fn()} />,
    );
  expect(choices(50000)).toContain("QR Ph");
  expect(choices(50001)).not.toContain("QR Ph");
  expect(choices(100000)).toContain("GCash");
  expect(choices(100001)).not.toContain("Maya");
  expect(choices(0)).not.toContain("GCash");
});

it.each([0, 100_000.01, 110_000])(
  'explains cash-only payment before selection for a total of %s',
  (amount) => {
    const guidance = paymentGuidance(amount, null);
    expect(guidance).toMatch(/only cash at pickup/i);
    expect(guidance).not.toContain('Xendit');
  },
);

it('keeps online guidance at the wallet limit and explains a cash selection', () => {
  expect(paymentGuidance(100_000, null)).toContain('Xendit');
  expect(paymentGuidance(100_000, 'GCASH')).toContain('Xendit');
  expect(paymentGuidance(100_000, 'CASH')).toContain('Pay at the cashier');
});
