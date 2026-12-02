import { describe, expect, it } from "vitest";
import { documentCountLabel, summarizeDocuments } from "./request-documents";

describe("summarizeDocuments", () => {
  it("returns a placeholder for an empty list", () => {
    expect(summarizeDocuments([])).toBe("No documents");
  });

  it("returns a single name unchanged", () => {
    expect(summarizeDocuments(["Transcript of Records"])).toBe(
      "Transcript of Records",
    );
  });

  it("joins names up to the default maximum", () => {
    expect(
      summarizeDocuments([
        "Transcript of Records",
        "Certificate of Enrollment",
      ]),
    ).toBe("Transcript of Records, Certificate of Enrollment");
  });

  it("truncates with a remainder count past the default maximum", () => {
    expect(
      summarizeDocuments([
        "Transcript of Records",
        "Certificate of Enrollment",
        "Good Moral Certificate",
      ]),
    ).toBe("Transcript of Records, Certificate of Enrollment + 1 more");
  });

  it("honours a custom maximum", () => {
    expect(summarizeDocuments(["A", "B", "C"], 1)).toBe("A + 2 more");
  });

  it("treats a non-positive maximum as one", () => {
    expect(summarizeDocuments(["A", "B"], 0)).toBe("A + 1 more");
  });
});

describe("documentCountLabel", () => {
  it("singularises one document", () => {
    expect(documentCountLabel(1)).toBe("1 document");
  });

  it("pluralises other counts", () => {
    expect(documentCountLabel(0)).toBe("0 documents");
    expect(documentCountLabel(3)).toBe("3 documents");
  });
});
