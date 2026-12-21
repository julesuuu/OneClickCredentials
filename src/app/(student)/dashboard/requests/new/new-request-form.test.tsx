import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { NewRequestForm } from "./NewRequestForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("../actions", () => ({ createDocumentRequest: vi.fn() }));

const documents = [
  { id: "1", name: "Diploma", price: 300, description: null },
  { id: "2", name: "Transcript", price: 500, description: null },
];

function renderForm(blocked: string[]) {
  return renderToStaticMarkup(
    <NewRequestForm documentTypes={documents} blockedDocumentTypeIds={blocked} />,
  );
}

it("directs students to their transactions when every document is already requested", () => {
  const html = renderForm(["1", "2"]);
  expect(html).toContain("already have active requests");
  expect(html).toContain('href="/dashboard/transactions"');
  expect(html).not.toContain("Submit Request");
  expect(html).not.toContain("Select one or more");
});

it("keeps selection available when only some current documents are blocked", () => {
  const html = renderForm(["1", "retired"]);
  expect(html).toContain("Submit Request");
  expect(html).toContain("Already active in another request");
  expect(html).toContain("Transcript");
});
