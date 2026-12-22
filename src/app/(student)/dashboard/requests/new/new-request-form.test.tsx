import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { createReview, NewRequestForm } from "./NewRequestForm";
import { clearDrafts, readDraft, writeDraft } from "./draft";
import { confirmRequest, lookupConfirmation } from "../actions";
import { PaymentChoices } from "./PaymentChoices";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("../actions", () => ({
  confirmRequest: vi.fn(),
  lookupConfirmation: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "student" } } }) },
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

function start() {
  const review = createReview("student", navigate);
  review.restore(["1", "2"]);
  review.toggle("1");
  review.proceed();
  review.choose("GCASH");
  return review;
}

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
  vi.mocked(lookupConfirmation)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(null);
  await review.restore(["1", "2"]);
  review.edit();
  review.toggle("2");
  expect(readDraft("student")).toEqual(draft);
  await review.restore(["1", "2"]);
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
