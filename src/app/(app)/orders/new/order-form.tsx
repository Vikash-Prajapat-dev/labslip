"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { inScreenLanguage } from "@/i18n/errors";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText, Field, Input, Select } from "@/components/ui/form";
import { ageInDays, shortAge } from "@/lib/ranges";
import { send } from "@/lib/send";

type Patient = {
  id: string;
  name: string;
  sex: "M" | "F" | "O";
  ageYears: number;
  ageMonths: number | null;
  ageRecordedAt: string;
};
type TestOption = { id: string; code: string; name: string; pricePaise: number | null };

export function OrderForm({ tests, panels }: { tests: TestOption[]; panels: { id: string; name: string }[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [found, setFound] = useState<Patient[]>();
  /** A patient id, or "new". */
  const [choice, setChoice] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [pickedPanels, setPickedPanels] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const needle = filter.trim().toLowerCase();
  const shown = tests.filter((test) => `${test.code} ${test.name}`.toLowerCase().includes(needle));

  async function search() {
    setError("");
    setChoice("");
    const response = await fetch(`/api/patients?phone=${encodeURIComponent(phone)}`);
    const json = await response.json();
    if (!response.ok) return setError(inScreenLanguage(json.error.message));
    setFound(json.patients);
    if (json.patients.length === 0) setChoice("new");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const age = {
      ageYears: Number(text("ageYears") || 0),
      ageMonths: text("ageMonths") === "" ? null : Number(text("ageMonths")),
    };
    setBusy(true);
    const result = await send<{ id: string }>("/api/orders", "POST", {
      ...(choice === "new"
        ? {
            patient: {
              name: text("name"),
              phone,
              ...age,
              sex: text("sex"),
              address: text("address"),
              consent: form.get("consent") === "on",
            },
          }
        : // Age is sent for a returning patient only if the desk typed a new one.
          { patientId: choice, ...(text("ageYears") !== "" && { age }) }),
      testIds: picked,
      panelIds: pickedPanels,
      referringDoctor: text("referringDoctor"),
      priority: text("priority"),
    });
    if (result.error !== undefined) {
      setBusy(false);
      return setError(result.error);
    }
    router.push(`/orders/${result.data.id}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <Field label={t("orders.patientPhone")}>
          <Input
            type="tel"
            inputMode="numeric"
            value={phone}
            required
            autoFocus
            onChange={(e) => {
              setPhone(e.target.value);
              setFound(undefined);
              setChoice("");
            }}
          />
        </Field>
        <Button type="submit" variant="secondary">
          {t("common.search")}
        </Button>
      </form>

      {!choice && <ErrorText>{error}</ErrorText>}

      {found && (
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1 font-semibold">{t("orders.patient")}</legend>
          {found.map((p) => (
            <label key={p.id} className="flex items-center gap-2">
              <input type="radio" name="choice" checked={choice === p.id} onChange={() => setChoice(p.id)} />
              {p.name} · {shortAge(ageInDays({ ...p, ageRecordedAt: new Date(p.ageRecordedAt) }))} ·{" "}
              {t(`sex.${p.sex}`)}
            </label>
          ))}
          <label className="flex items-center gap-2">
            <input type="radio" name="choice" checked={choice === "new"} onChange={() => setChoice("new")} />
            {t("orders.newPatient")}
          </label>
        </fieldset>
      )}

      {choice && (
        <form key={choice} onSubmit={save} className="flex flex-col gap-5">
          {choice === "new" ? (
            <fieldset className="grid gap-3 sm:grid-cols-4">
              <Field label={t("orders.name")} className="sm:col-span-2">
                <Input name="name" required maxLength={120} />
              </Field>
              <Field label={t("orders.ageYears")}>
                <Input name="ageYears" type="number" min={0} max={120} required />
              </Field>
              <Field label={t("orders.ageMonths")}>
                <Input name="ageMonths" type="number" min={0} max={11} />
              </Field>
              <Field label={t("test.sex")}>
                <Select name="sex" required defaultValue="">
                  <option value="" disabled />
                  {(["M", "F", "O"] as const).map((s) => (
                    <option key={s} value={s}>
                      {t(`sex.${s}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("orders.address")} className="sm:col-span-3">
                <Input name="address" maxLength={300} />
              </Field>
              <label className="col-span-full flex items-start gap-2 text-sm">
                <input type="checkbox" name="consent" required className="mt-1" />
                {t("orders.consent")}
              </label>
            </fieldset>
          ) : (
            <fieldset className="grid gap-3 sm:grid-cols-4">
              <Field label={t("orders.correctAgeYears")}>
                <Input name="ageYears" type="number" min={0} max={120} />
              </Field>
              <Field label={t("orders.ageMonths")}>
                <Input name="ageMonths" type="number" min={0} max={11} />
              </Field>
            </fieldset>
          )}

          <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <legend className="mb-1 font-semibold">{t("nav.panels")}</legend>
            {panels.map((panel) => (
              <label key={panel.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={pickedPanels.includes(panel.id)}
                  onChange={() => setPickedPanels(toggle(pickedPanels, panel.id))}
                />
                {panel.name}
              </label>
            ))}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">{t("orders.tests")}</legend>
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              // Enter here must not place the order.
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              placeholder={t("catalogue.search")}
              aria-label={t("catalogue.search")}
              className="max-w-xs"
            />
            <div className="grid max-h-64 gap-1 overflow-y-auto rounded-md border p-2 text-sm sm:grid-cols-2">
              {shown.map((test) => (
                <label key={test.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={picked.includes(test.id)}
                    onChange={() => setPicked(toggle(picked, test.id))}
                  />
                  {test.name} <span className="text-muted-foreground">({test.code})</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("orders.doctor")}>
              <Input name="referringDoctor" maxLength={120} />
            </Field>
            <Field label={t("orders.priority")}>
              <Select name="priority">
                <option value="ROUTINE">{t("priority.ROUTINE")}</option>
                <option value="URGENT">{t("priority.URGENT")}</option>
              </Select>
            </Field>
          </div>

          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy} className="self-start">
            {t("orders.place")}
          </Button>
        </form>
      )}
    </div>
  );
}
