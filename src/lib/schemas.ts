// Zod schemas for everything the API accepts.
import { z } from "zod";
import { MAX_AGE_DAYS, rangeProblems } from "./ranges";
import { ROLES } from "./roles";

export const DEPARTMENTS = ["HAEMATOLOGY", "BIOCHEMISTRY", "SEROLOGY", "MICROBIOLOGY", "URINE"] as const;
export const SAMPLE_TYPES = ["EDTA_BLOOD", "SERUM", "FLUORIDE_PLASMA", "CITRATE_PLASMA", "URINE", "SWAB"] as const;

const limit = z.number().finite().gt(-1e8).lt(1e8).nullable().default(null);
const age = z.number().int().min(0).max(MAX_AGE_DAYS);

export const rangeSchema = z.object({
  sex: z.enum(["M", "F", "ANY"]),
  ageMinDays: age,
  ageMaxDays: age,
  low: limit,
  high: limit,
  criticalLow: limit,
  criticalHigh: limit,
  text: z
    .string()
    .trim()
    .max(200)
    .nullable()
    .default(null)
    .transform((v) => v || null),
});

const ranges = z
  .array(rangeSchema)
  .max(40)
  .superRefine((value, ctx) => {
    for (const message of rangeProblems(value)) ctx.addIssue({ code: "custom", message });
  });

const testFields = {
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{1,20}$/, "Code: up to 20 letters, digits, - or _"),
  name: z.string().trim().min(1, "Name is required").max(120),
  department: z.enum(DEPARTMENTS),
  sampleType: z.enum(SAMPLE_TYPES),
  unit: z.string().trim().max(30),
  decimals: z.number().int().min(0).max(4),
  method: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .transform((v) => v || null),
  pricePaise: z.number().int().min(0).max(100_000_000).nullable(),
  active: z.boolean(),
};

export const testCreateSchema = z.object({
  ...testFields,
  unit: testFields.unit.default(""),
  decimals: testFields.decimals.default(0),
  method: testFields.method.default(null),
  pricePaise: testFields.pricePaise.default(null),
  active: testFields.active.default(true),
  ranges: ranges.default([]),
});

/** Only the fields sent are changed. Sending `ranges` replaces them all. */
export const testUpdateSchema = z
  .object(testFields)
  .extend({ ranges })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

export const panelSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  testIds: z
    .array(z.string().min(1))
    .min(1, "Pick at least one test")
    .max(100)
    .transform((ids) => [...new Set(ids)]),
});

export const importSchema = z.object({
  csv: z.string().min(1, "The file is empty").max(1_000_000, "The file is larger than 1 MB"),
  dryRun: z.boolean().default(true),
});

/** Accepts "+91 98765 43210" and "098765 43210" as well as the plain 10 digits. */
export function normalisePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

const phone = z
  .string()
  .transform(normalisePhone)
  .pipe(z.string().regex(/^\d{10}$/, "Phone number must have 10 digits"));
// bcrypt ignores everything after 72 bytes, so refuse longer passwords.
const password = z
  .string()
  .min(8, "Password needs at least 8 characters")
  .refine((v) => new TextEncoder().encode(v).length <= 72, "Password is too long");

export const userCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  phone,
  role: z.enum(ROLES),
  password,
});

/** A small picture kept in the database, so backups include it. SVG is refused: it can carry script. */
const picture = z
  .string()
  .max(300_000, "The picture must be under 200 KB")
  .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/, "Choose a PNG or JPEG picture")
  .nullable();

export const labSchema = z.object({
  name: z.string().trim().min(1, "Lab name is required").max(120),
  address: z.string().trim().max(300),
  registrationNo: z.string().trim().max(60),
  reportFooter: z.string().trim().max(500),
  logoUrl: picture.optional(),
});

/** Irreversible, so the caller has to say so. */
export const confirmSchema = z.object({ confirm: z.literal(true, "Confirmation is needed") });

export const userUpdateSchema = z
  .object({
    signatureUrl: picture,
    name: z.string().trim().min(1).max(120),
    phone,
    role: z.enum(ROLES),
    password,
    active: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

const ageFields = {
  ageYears: z.number().int().min(0).max(120),
  ageMonths: z.number().int().min(0).max(11).nullable().default(null),
};

export const orderSchema = z
  .object({
    /** A returning patient, or `patient` for a new one. */
    patientId: z.string().min(1).optional(),
    age: z.object(ageFields).optional(),
    patient: z
      .object({
        name: z.string().trim().min(1, "Patient name is required").max(120),
        phone,
        ...ageFields,
        sex: z.enum(["M", "F", "O"]),
        address: z
          .string()
          .trim()
          .max(300)
          .nullable()
          .default(null)
          .transform((v) => v || null),
        consent: z.literal(true, "The patient's consent is needed"),
      })
      .optional(),
    testIds: z.array(z.string().min(1)).max(100).default([]),
    panelIds: z.array(z.string().min(1)).max(30).default([]),
    referringDoctor: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .default(null)
      .transform((v) => v || null),
    priority: z.enum(["ROUTINE", "URGENT"]).default("ROUTINE"),
  })
  .refine((v) => Boolean(v.patientId) !== Boolean(v.patient), "Pick one patient, or enter a new one")
  .refine((v) => v.testIds.length + v.panelIds.length > 0, "Pick at least one test or panel");

export const resultSchema = z
  .object({
    orderTestId: z.string().min(1),
    value: z.string().trim().min(1, "Type a result").max(200),
    comment: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .default(null)
      .transform((v) => v || null),
    /** The version on screen, 0 if none, so two people cannot overwrite each other unseen. */
    previousVersion: z.number().int().min(0),
    reason: z.string().trim().max(300).default(""),
  })
  .refine((v) => v.previousVersion === 0 || v.reason.length >= 3, "Say why the result is being corrected");

export const REJECT_REASONS = ["HAEMOLYSED", "INSUFFICIENT", "WRONG_TUBE", "UNLABELLED", "CLOTTED"] as const;
export const rejectSchema = z.object({ reason: z.enum(REJECT_REASONS, "Choose a reason") });
