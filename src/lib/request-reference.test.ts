import { describe, expect, it } from "vitest";
import { formatRequestReference } from "./request-reference";

describe("formatRequestReference", () => {
  it("formats a padded sequence", () => {
    expect(formatRequestReference(2026, 42)).toBe("OCC-2026-0042");
  });

  it("pads the first request of the year", () => {
    expect(formatRequestReference(2027, 1)).toBe("OCC-2027-0001");
  });

  it("does not truncate sequences past four digits", () => {
    expect(formatRequestReference(2026, 10000)).toBe("OCC-2026-10000");
  });
});
