import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { createReview, NewRequestForm } from "./NewRequestForm";
import { clearDrafts, readDraft, writeDraft } from "./draft";
import { confirmRequest } from "../actions";
import { PaymentChoices } from "./PaymentChoices";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("../actions", () => ({ confirmRequest: vi.fn() }));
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
const saved = { requestId: "req", checkoutUrl: null };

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

it("explains unavailable selections and removes them", () => {
  writeDraft("student", { documentIds: ["1", "gone"], submitToken: "token" });
  const review = createReview("student", navigate);
  review.restore(["1"]);
  expect(readDraft("student")?.documentIds).toEqual(["1"]);
  expect(review.snapshot().message).toMatch(/unavailable/);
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
    .mockResolvedValue(saved);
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
