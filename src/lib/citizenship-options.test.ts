import { describe, expect, it } from "vitest";
import {
  citizenshipOptions,
  filterCitizenshipOptions,
} from "./citizenship-options";

describe("citizenship options", () => {
  it("includes Filipino and excludes the duplicate Philippines country entry", () => {
    expect(citizenshipOptions).toContainEqual({
      value: "FILIPINO",
      label: "Filipino",
    });
    expect(
      citizenshipOptions.some(
        (option) => String(option.value) === "PHILIPPINES",
      ),
    ).toBe(false);
  });

  it("filters options by label, case-insensitively, and matches Philippines to Filipino", () => {
    expect(filterCitizenshipOptions("canada")).toContainEqual({
      value: "CANADA",
      label: "Canada",
    });
    expect(filterCitizenshipOptions("PHILIPPINES")).toContainEqual({
      value: "FILIPINO",
      label: "Filipino",
    });
  });
});
