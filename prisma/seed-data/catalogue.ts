// Demo catalogue with typical textbook reference ranges.
// A real lab MUST check every range against its own analysers and methods.
import type { Department, RangeSex, SampleType } from "@prisma/client";

const YEAR = 365;
export const ADULT_MIN_DAYS = 18 * YEAR;
export const MAX_AGE_DAYS = 150 * YEAR;

export type SeedRange = {
  sex: RangeSex;
  ageMinDays: number;
  ageMaxDays: number;
  low?: number;
  high?: number;
  criticalLow?: number;
  criticalHigh?: number;
  text?: string;
};

export type SeedTest = {
  code: string;
  name: string;
  department: Department;
  sampleType: SampleType;
  unit: string;
  decimals: number;
  ranges: SeedRange[];
};

type Limits = Omit<SeedRange, "sex" | "ageMinDays" | "ageMaxDays">;

const lim = (low?: number, high?: number, criticalLow?: number, criticalHigh?: number): Limits => ({
  low,
  high,
  criticalLow,
  criticalHigh,
});

const all = (l: Limits): SeedRange[] => [
  { sex: "ANY", ageMinDays: 0, ageMaxDays: MAX_AGE_DAYS, ...l },
];
const adult = (l: Limits): SeedRange[] => [
  { sex: "ANY", ageMinDays: ADULT_MIN_DAYS, ageMaxDays: MAX_AGE_DAYS, ...l },
];
const adultBySex = (male: Limits, female: Limits): SeedRange[] => [
  { sex: "M", ageMinDays: ADULT_MIN_DAYS, ageMaxDays: MAX_AGE_DAYS, ...male },
  { sex: "F", ageMinDays: ADULT_MIN_DAYS, ageMaxDays: MAX_AGE_DAYS, ...female },
];
/** Age band for children, both sexes. Ages are in days, inclusive. */
const band = (ageMinDays: number, ageMaxDays: number, l: Limits): SeedRange => ({
  sex: "ANY",
  ageMinDays,
  ageMaxDays,
  ...l,
});
const expected = (text: string): SeedRange[] => all({ text });

const make =
  (department: Department, sampleType: SampleType) =>
  (code: string, name: string, unit: string, decimals: number, ranges: SeedRange[]): SeedTest => ({
    code,
    name,
    department,
    sampleType,
    unit,
    decimals,
    ranges,
  });

const haem = make("HAEMATOLOGY", "EDTA_BLOOD");
const serum = make("BIOCHEMISTRY", "SERUM");
const sugar = make("BIOCHEMISTRY", "FLUORIDE_PLASMA");
const edtaChem = make("BIOCHEMISTRY", "EDTA_BLOOD");
const urine = make("URINE", "URINE");
const serology = make("SEROLOGY", "SERUM");
const micro = make("MICROBIOLOGY", "URINE");

const childEnd = ADULT_MIN_DAYS - 1;

export const TESTS: SeedTest[] = [
  // Haematology
  haem("HB", "Haemoglobin", "g/dL", 1, [
    band(0, 29, lim(13.5, 22, 9, 24)),
    band(30, 6 * YEAR - 1, lim(10.5, 14, 7, 20)),
    band(6 * YEAR, childEnd, lim(11.5, 15.5, 7, 20)),
    ...adultBySex(lim(13, 17, 7, 20), lim(12, 15, 7, 20)),
  ]),
  haem("RBC", "RBC count", "million/µL", 2, adultBySex(lim(4.5, 5.5), lim(3.8, 4.8))),
  haem("PCV", "Packed cell volume", "%", 1, adultBySex(lim(40, 50, 20, 60), lim(36, 46, 20, 60))),
  haem("MCV", "Mean corpuscular volume", "fL", 1, adult(lim(83, 101))),
  haem("MCH", "Mean corpuscular haemoglobin", "pg", 1, adult(lim(27, 32))),
  haem("MCHC", "Mean corpuscular Hb concentration", "g/dL", 1, adult(lim(31.5, 34.5))),
  haem("WBC", "Total leucocyte count", "/µL", 0, [
    band(0, 29, lim(9000, 30000, 4000, 40000)),
    band(30, 6 * YEAR - 1, lim(5000, 17000, 2000, 30000)),
    band(6 * YEAR, childEnd, lim(4500, 13500, 2000, 30000)),
    ...adult(lim(4000, 10000, 2000, 30000)),
  ]),
  haem("NEUT", "Neutrophils", "%", 0, adult(lim(40, 80))),
  haem("LYMPH", "Lymphocytes", "%", 0, adult(lim(20, 40))),
  haem("MONO", "Monocytes", "%", 0, adult(lim(2, 10))),
  haem("EOS", "Eosinophils", "%", 0, adult(lim(1, 6))),
  haem("PLT", "Platelet count", "/µL", 0, all(lim(150000, 410000, 20000, 1000000))),
  haem("ESR", "Erythrocyte sedimentation rate", "mm/hr", 0, adultBySex(lim(0, 15), lim(0, 20))),

  // Sugar
  sugar("FBS", "Fasting blood sugar", "mg/dL", 0, adult(lim(70, 100, 50, 450))),
  sugar("PPBS", "Post-prandial blood sugar", "mg/dL", 0, adult(lim(70, 140, 50, 450))),
  sugar("RBS", "Random blood sugar", "mg/dL", 0, adult(lim(70, 140, 50, 450))),
  edtaChem("HBA1C", "HbA1c", "%", 1, adult(lim(4, 5.6))),

  // Liver function
  serum("TBIL", "Bilirubin, total", "mg/dL", 2, adult(lim(0.3, 1.2, undefined, 15))),
  serum("DBIL", "Bilirubin, direct", "mg/dL", 2, adult(lim(0, 0.3))),
  serum("IBIL", "Bilirubin, indirect", "mg/dL", 2, adult(lim(0.2, 0.9))),
  serum("AST", "AST (SGOT)", "U/L", 0, adult(lim(0, 40))),
  serum("ALT", "ALT (SGPT)", "U/L", 0, adult(lim(0, 41))),
  serum("ALP", "Alkaline phosphatase", "U/L", 0, [
    band(YEAR, childEnd, lim(100, 390)),
    ...adult(lim(40, 130)),
  ]),
  serum("GGT", "Gamma GT", "U/L", 0, adultBySex(lim(10, 71), lim(6, 42))),
  serum("TP", "Total protein", "g/dL", 1, adult(lim(6.4, 8.3))),
  serum("ALB", "Albumin", "g/dL", 1, adult(lim(3.5, 5.2))),
  serum("GLOB", "Globulin", "g/dL", 1, adult(lim(2, 3.5))),
  serum("AGR", "A/G ratio", "", 1, adult(lim(1, 2.1))),

  // Kidney function
  serum("UREA", "Blood urea", "mg/dL", 0, adult(lim(17, 43, undefined, 200))),
  serum("BUN", "Blood urea nitrogen", "mg/dL", 0, adult(lim(8, 20, undefined, 100))),
  serum("CREAT", "Serum creatinine", "mg/dL", 2, [
    band(YEAR, childEnd, lim(0.3, 1)),
    ...adultBySex(lim(0.7, 1.3, undefined, 7), lim(0.6, 1.1, undefined, 7)),
  ]),
  serum("URIC", "Uric acid", "mg/dL", 1, adultBySex(lim(3.5, 7.2), lim(2.6, 6))),
  serum("NA", "Sodium", "mmol/L", 0, all(lim(136, 145, 120, 160))),
  serum("K", "Potassium", "mmol/L", 1, adult(lim(3.5, 5.1, 2.5, 6.5))),
  serum("CL", "Chloride", "mmol/L", 0, all(lim(98, 107, 80, 120))),
  serum("CA", "Calcium, total", "mg/dL", 1, adult(lim(8.6, 10.2, 6.5, 13))),
  serum("PHOS", "Phosphorus", "mg/dL", 1, adult(lim(2.5, 4.5, 1, undefined))),

  // Lipids
  serum("CHOL", "Cholesterol, total", "mg/dL", 0, adult(lim(undefined, 200))),
  serum("TG", "Triglycerides", "mg/dL", 0, adult(lim(undefined, 150, undefined, 1000))),
  serum("HDL", "HDL cholesterol", "mg/dL", 0, adultBySex(lim(40), lim(50))),
  serum("LDL", "LDL cholesterol", "mg/dL", 0, adult(lim(undefined, 100))),
  serum("VLDL", "VLDL cholesterol", "mg/dL", 0, adult(lim(undefined, 30))),

  // Thyroid
  serum("T3", "T3, total", "ng/dL", 0, adult(lim(80, 200))),
  serum("T4", "T4, total", "µg/dL", 1, adult(lim(5.1, 14.1))),
  serum("TSH", "TSH", "µIU/mL", 2, adult(lim(0.27, 4.2))),

  // Urine routine
  urine("UCOL", "Urine colour", "", 0, expected("Pale yellow")),
  urine("UAPP", "Urine appearance", "", 0, expected("Clear")),
  urine("UPH", "Urine pH", "", 1, all(lim(4.6, 8))),
  urine("USG", "Urine specific gravity", "", 3, all(lim(1.005, 1.03))),
  urine("UPRO", "Urine protein", "", 0, expected("Negative")),
  urine("UGLU", "Urine glucose", "", 0, expected("Negative")),
  urine("UKET", "Urine ketones", "", 0, expected("Negative")),
  urine("UBLD", "Urine blood", "", 0, expected("Negative")),
  urine("UPUS", "Urine pus cells", "/HPF", 0, all(lim(0, 5))),
  urine("URBC", "Urine RBCs", "/HPF", 0, all(lim(0, 2))),
  urine("UEPI", "Urine epithelial cells", "/HPF", 0, all(lim(0, 5))),

  // Serology and microbiology
  serology("CRP", "C-reactive protein", "mg/L", 1, all(lim(undefined, 5))),
  serology("HBSAG", "HBsAg (rapid)", "", 0, expected("Non-reactive")),
  serology("HIV", "HIV 1 and 2 antibodies (screening)", "", 0, expected("Non-reactive")),
  micro("UCULT", "Urine culture", "", 0, expected("No growth")),
];

export const PANELS: { name: string; codes: string[] }[] = [
  {
    name: "Complete blood count (CBC)",
    codes: ["HB", "RBC", "PCV", "MCV", "MCH", "MCHC", "WBC", "NEUT", "LYMPH", "MONO", "EOS", "PLT"],
  },
  {
    name: "Liver function test (LFT)",
    codes: ["TBIL", "DBIL", "IBIL", "AST", "ALT", "ALP", "GGT", "TP", "ALB", "GLOB", "AGR"],
  },
  {
    name: "Kidney function test (KFT)",
    codes: ["UREA", "BUN", "CREAT", "URIC", "NA", "K", "CL", "CA", "PHOS"],
  },
  { name: "Lipid profile", codes: ["CHOL", "TG", "HDL", "LDL", "VLDL"] },
  { name: "Blood sugar (fasting and PP)", codes: ["FBS", "PPBS"] },
  { name: "Thyroid profile", codes: ["T3", "T4", "TSH"] },
  {
    name: "Urine routine",
    codes: ["UCOL", "UAPP", "UPH", "USG", "UPRO", "UGLU", "UKET", "UBLD", "UPUS", "URBC", "UEPI"],
  },
];
