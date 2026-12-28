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

export const OTHER_CITIZENSHIP = "OTHER";

const requiredText = (label: string) =>
  z.string().trim().min(1, `${label} is required`).toUpperCase();

const step1Shape = {
  firstName: requiredText("First name"),
  middleName: z.string().trim().toUpperCase().optional(),
  lastName: requiredText("Last name"),
  nickname: z.string().trim().toUpperCase().optional(),
  citizenship: requiredText("Citizenship"),
  otherCitizenship: z.string().trim().optional(),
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
};

export const step1Schema = z
  .object(step1Shape)
  .superRefine((value, context) => {
    if (
      value.citizenship === OTHER_CITIZENSHIP &&
      !value.otherCitizenship?.trim()
    ) {
      context.addIssue({
        code: "custom",
        path: ["otherCitizenship"],
        message: "Citizenship is required",
      });
    }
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

const validateOtherCitizenship = (
  value: { citizenship: string; otherCitizenship?: string },
  context: z.RefinementCtx,
) => {
  if (
    value.citizenship === OTHER_CITIZENSHIP &&
    !value.otherCitizenship?.trim()
  ) {
    context.addIssue({
      code: "custom",
      path: ["otherCitizenship"],
      message: "Citizenship is required",
    });
  }
};

const studentFormShape = { ...step1Shape, ...step2Schema.shape };

export const studentFormSchema = z
  .object(studentFormShape)
  .superRefine(validateOtherCitizenship);

export const profileUpdateSchema = z
  .object(studentFormShape)
  .omit({ lrn: true, studentNumber: true })
  .superRefine(validateOtherCitizenship);

export function normalizedCitizenship(
  citizenship: string,
  otherCitizenship?: string,
) {
  return citizenship === OTHER_CITIZENSHIP
    ? (otherCitizenship ?? "").trim().toUpperCase()
    : citizenship;
}

export type StudentFormValues = z.infer<typeof studentFormSchema>;
export type Step1Values = z.infer<typeof step1Schema>;
export type Step2Values = z.infer<typeof step2Schema>;
