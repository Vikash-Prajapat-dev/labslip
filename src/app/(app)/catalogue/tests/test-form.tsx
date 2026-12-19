"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText, Field, Input, Select } from "@/components/ui/form";
import type { TestDto } from "@/lib/catalogue";
import { ageBand, formatAge, formatUpperAge, type RangeInput, type RangeSexName } from "@/lib/ranges";
import { DEPARTMENTS, SAMPLE_TYPES } from "@/lib/schemas";
import { send } from "@/lib/send";

const LIMITS = ["low", "high", "criticalLow", "criticalHigh"] as const;

/** A range as typed: every box is text until saved. */
type RangeRow = Record<"from" | "below" | "text" | (typeof LIMITS)[number], string> & {
  sex: RangeSexName;
  key: number;
};

const toRow = (r: RangeInput, key: number): RangeRow => ({
  key,
  sex: r.sex,
  from: formatAge(r.ageMinDays),
  below: formatUpperAge(r.ageMaxDays),
  low: r.low?.toString() ?? "",
  high: r.high?.toString() ?? "",
  criticalLow: r.criticalLow?.toString() ?? "",
  criticalHigh: r.criticalHigh?.toString() ?? "",
  text: r.text ?? "",
});

const emptyRow = (key: number): RangeRow => ({
  key,
  sex: "ANY",
  from: "18y",
  below: "",
  low: "",
  high: "",
  criticalLow: "",
  criticalHigh: "",
  text: "",
});

export function TestForm({ test, readOnly }: { test?: TestDto; readOnly: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [rows, setRows] = useState<RangeRow[]>(() => test?.ranges.map(toRow) ?? []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (key: number, field: keyof RangeRow, value: string) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const addRow = () => setRows((all) => [...all, emptyRow(Math.max(-1, ...all.map((r) => r.key)) + 1)]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");

    const ranges: RangeInput[] = [];
    for (const [i, row] of rows.entries()) {
      const band = ageBand(row.from, row.below);
      const bad = LIMITS.find((f) => row[f].trim() !== "" && !Number.isFinite(Number(row[f])));
      if (typeof band === "string" || bad) {
        return setError(`${t("test.range")} ${i + 1}: ${typeof band === "string" ? band : t("test.notNumber")}`);
      }
      const value = (f: (typeof LIMITS)[number]) => (row[f].trim() === "" ? null : Number(row[f]));
      ranges.push({
        sex: row.sex,
        ...band,
        low: value("low"),
        high: value("high"),
        criticalLow: value("criticalLow"),
        criticalHigh: value("criticalHigh"),
        text: row.text.trim() || null,
      });
    }

    setBusy(true);
    const result = await send(test ? `/api/tests/${test.id}` : "/api/tests", test ? "PATCH" : "POST", {
      code: text("code"),
      name: text("name"),
      department: text("department"),
      sampleType: text("sampleType"),
      unit: text("unit"),
      decimals: Number(text("decimals") || 0),
      method: text("method") || null,
      pricePaise: text("price") === "" ? null : Math.round(Number(text("price")) * 100),
      active: form.get("active") === "on",
      ranges,
    });
    setBusy(false);
    if (result.error !== undefined) return setError(result.error);
    router.push("/catalogue");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-3">
        <Field label={t("test.code")}>
          <Input name="code" defaultValue={test?.code} required maxLength={20} />
        </Field>
        <Field label={t("test.name")} className="sm:col-span-2">
          <Input name="name" defaultValue={test?.name} required maxLength={120} />
        </Field>
        <Field label={t("test.department")}>
          <Select name="department" defaultValue={test?.department}>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {t(`departments.${d}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("test.sampleType")}>
          <Select name="sampleType" defaultValue={test?.sampleType}>
            {SAMPLE_TYPES.map((s) => (
              <option key={s} value={s}>
                {t(`sampleTypes.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("test.unit")}>
          <Input name="unit" defaultValue={test?.unit} maxLength={30} />
        </Field>
        <Field label={t("test.decimals")}>
          <Input name="decimals" type="number" min={0} max={4} defaultValue={test?.decimals ?? 0} />
        </Field>
        <Field label={t("test.method")}>
          <Input name="method" defaultValue={test?.method ?? ""} maxLength={120} />
        </Field>
        <Field label={t("test.price")}>
          <Input
            name="price"
            type="number"
            min={0}
            step="0.01"
            defaultValue={test?.pricePaise == null ? "" : test.pricePaise / 100}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="active" defaultChecked={test?.active ?? true} />
          {t("common.active")}
        </label>
      </fieldset>

      <fieldset disabled={readOnly} className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold">{t("test.ranges")}</legend>
        <p className="text-sm text-muted-foreground">{t("test.ageHelp")}</p>
        {rows.map((row) => (
          <div key={row.key} className="grid grid-cols-2 gap-2 rounded-lg border p-3 sm:grid-cols-4">
            <Field label={t("test.sex")}>
              <Select value={row.sex} onChange={(e) => change(row.key, "sex", e.target.value)}>
                {(["ANY", "M", "F"] as const).map((s) => (
                  <option key={s} value={s}>
                    {t(`sex.${s}`)}
                  </option>
                ))}
              </Select>
            </Field>
            {(["from", "below", "text", ...LIMITS] as const).map((field) => (
              <Field key={field} label={t(`test.${field}`)}>
                <Input value={row[field]} onChange={(e) => change(row.key, field, e.target.value)} />
              </Field>
            ))}
            {!readOnly && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="col-span-full justify-self-end"
                onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}
              >
                {t("test.removeRange")}
              </Button>
            )}
          </div>
        ))}
        {!readOnly && (
          <Button type="button" variant="outline" className="self-start" onClick={addRow}>
            {t("test.addRange")}
          </Button>
        )}
      </fieldset>

      <ErrorText>{error}</ErrorText>
      {!readOnly && (
        <Button type="submit" disabled={busy} className="self-start">
          {t("common.save")}
        </Button>
      )}
    </form>
  );
}
