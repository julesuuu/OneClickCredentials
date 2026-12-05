import { describe, expect, it } from "vitest";
import { studentFormSchema } from "./types";

const profile = {
  fullName: "Alex Santos",
  gender: "OTHER",
  birthDate: "2003-08-04",
  phoneNumber: "09123456789",
  lrn: "123456789012",
  studentNumber: "2026-001",
  course: "BSIT",
  yearLevel: "FIRST_YEAR",
};

describe("onboarding without enrollment documents", () => {
  it("accepts a complete profile without any upload", () => {
    expect(studentFormSchema.safeParse(profile).success).toBe(true);
  });

  it("still requires a valid learner reference number", () => {
    expect(studentFormSchema.safeParse({ ...profile, lrn: "" }).success).toBe(
      false,
    );
  });
});
