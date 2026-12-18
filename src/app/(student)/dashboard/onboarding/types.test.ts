import { describe, expect, it } from "vitest";
import {
  normalizedCitizenship,
  studentFormSchema,
} from "./types";

const profile = {
  firstName: "Alex",
  middleName: "Cruz",
  lastName: "Santos",
  citizenship: "Filipino",
  civilStatus: "Single",
  address: "Quezon City",
  contactEmail: "alex@example.com",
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

  it("capitalizes student records while preserving the contact mailbox", () => {
    const saved = studentFormSchema.parse({
      ...profile,
      nickname: " Lex ",
      studentNumber: "ab-123",
      contactEmail: "Alex.Santos@example.com",
    });
    expect(saved).toMatchObject({
      firstName: "ALEX",
      middleName: "CRUZ",
      lastName: "SANTOS",
      nickname: "LEX",
      citizenship: "FILIPINO",
      civilStatus: "SINGLE",
      address: "QUEZON CITY",
      studentNumber: "AB-123",
      contactEmail: "Alex.Santos@example.com",
    });
  });

  it("accepts citizenship values selected from the standard options", () => {
    expect(
      studentFormSchema.safeParse({ ...profile, citizenship: "Filipino" })
        .success,
    ).toBe(true);
  });

  it("requires a custom citizenship when Other is selected", () => {
    expect(
      studentFormSchema.safeParse({ ...profile, citizenship: "OTHER" })
        .success,
    ).toBe(false);
    expect(
      studentFormSchema.safeParse({
        ...profile,
        citizenship: "OTHER",
        otherCitizenship: "Canadian",
      }).success,
    ).toBe(true);
  });

  it("normalizes the custom citizenship for storage", () => {
    expect(normalizedCitizenship("OTHER", " Canadian ")).toBe("CANADIAN");
    expect(normalizedCitizenship("FILIPINO")).toBe("FILIPINO");
  });

  it("accepts blank school identifiers and nickname", () => {
    expect(
      studentFormSchema.safeParse({
        ...profile,
        lrn: "",
        studentNumber: "",
        nickname: "",
      }).success,
    ).toBe(true);
  });

  it.each(["lrn", "course", "yearLevel", "contactEmail", "birthDate"])(
    "rejects an invalid %s",
    (field) => {
      expect(
        studentFormSchema.safeParse({ ...profile, [field]: "invalid" }).success,
      ).toBe(false);
    },
  );
});
