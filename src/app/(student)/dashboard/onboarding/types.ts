import * as z from "zod";

export const genderOptions = [
  "MALE",
  "FEMALE",
  "NON_BINARY",
  "PREFER_NOT_TO_SAY",
  "OTHER",
] as const;

export const courseOptions = [
  "BSIT",
  "BSHM",
  "BSBA",
  "BEED",
  "BSED",
  "BSCRIM",
] as const;

export const yearLevelOptions = [
  "FIRST_YEAR",
  "SECOND_YEAR",
  "THIRD_YEAR",
  "FOURTH_YEAR",
  "GRADUATE",
  "IRREGULAR",
] as const;

export const civilStatuses = [
  "Single",
  "Married",
  "Separated",
  "Widowed",
  "Divorced",
  "Other",
] as const;

const requiredText = (label: string) =>
  z.string().trim().min(1, `${label} is required`).toUpperCase();

export const step1Schema = z.object({
  firstName: requiredText("First name"),
  middleName: requiredText("Middle name"),
  lastName: requiredText("Last name"),
  nickname: z.string().trim().toUpperCase().optional(),
  citizenship: requiredText("Citizenship"),
  civilStatus: z.enum(civilStatuses, { message: "Select your civil status" })
    .transform((value) => value.toUpperCase()),
  address: requiredText("Address"),
  contactEmail: z.string().trim().email("Enter a valid contact email"),
  gender: z.enum(genderOptions),
  birthDate: z.iso.date("Enter a valid birth date"),
  phoneNumber: z
    .string()
    .regex(
      /^09\d{9}$/,
      "Must be a valid 11-digit PH mobile number starting with 09",
    ),
});

export const step2Schema = z.object({
  lrn: z
    .string()
    .trim()
    .regex(/^(?:\d{12})?$/, "LRN must be exactly 12 digits")
    .optional(),
  studentNumber: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .transform((val) => (val === "" || !val ? "N/A" : val)),
  course: z.enum(courseOptions, { message: "Select your course" }),
  yearLevel: z.enum(yearLevelOptions, { message: "Select your year level" }),
});

export const studentFormSchema = step1Schema.extend(step2Schema.shape);

export type StudentFormValues = z.infer<typeof studentFormSchema>;
export type Step1Values = z.infer<typeof step1Schema>;
export type Step2Values = z.infer<typeof step2Schema>;
