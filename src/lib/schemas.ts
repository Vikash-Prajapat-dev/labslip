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

export const userUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    phone,
    role: z.enum(ROLES),
    password,
    active: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");
