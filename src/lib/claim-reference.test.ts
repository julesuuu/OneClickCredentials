import { expect, it } from "vitest";
import { parseClaimReference } from "./request-reference";

it("accepts only a full OCC reference, including five-digit sequences", () => {
  expect(parseClaimReference("OCC-2026-0001")).toBe("OCC-2026-0001");
  expect(parseClaimReference("OCC-2026-10000")).toBe("OCC-2026-10000");
  for (const value of [null, 42, "", "OCC-26-01", "https://example.org/OCC-2026-0001",
    "OCC-2026-0001\nextra", "OCC-2026-0001?release=true"]) {
    expect(parseClaimReference(value)).toBeNull();
  }
});
