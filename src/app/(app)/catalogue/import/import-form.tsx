"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/form";
import { inScreenLanguage } from "@/i18n/errors";
import { send } from "@/lib/send";

type Summary = { created: number; updated: number; errors: string[]; saved: boolean };

export function ImportForm() {
  const t = useTranslations("import");
  const router = useRouter();
  const [csv, setCsv] = useState("");
  const [summary, setSummary] = useState<Summary>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(text: string, dryRun: boolean) {
    setBusy(true);
    setError("");
    const result = await send<Summary>("/api/tests/import", "POST", { csv: text, dryRun });
    setBusy(false);
    setSummary(result.data);
    if (result.error !== undefined) setError(result.error);
    else if (result.data.saved) router.refresh();
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so that picking the corrected file again is noticed.
    event.target.value = "";
    if (!file) return;
    setSummary(undefined);
    if (file.size > 1_000_000) return setError(t("tooBig"));
    const text = await file.text();
    setCsv(text);
    await run(text, true);
  }

  return (
    <div className="flex flex-col gap-3">
      <input type="file" accept=".csv,text/csv" onChange={choose} aria-label={t("choose")} />
      <ErrorText>{error}</ErrorText>
      {summary && summary.errors.length > 0 && (
        <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
          {summary.errors.slice(0, 50).map((message, i) => (
            <li key={i}>{inScreenLanguage(message)}</li>
          ))}
        </ul>
      )}
      {summary && summary.errors.length === 0 && (
        <>
          <p role="status">
            {t(summary.saved ? "done" : "preview", { created: summary.created, updated: summary.updated })}
          </p>
          {!summary.saved && (
            <Button type="button" className="self-start" disabled={busy} onClick={() => run(csv, false)}>
              {t("confirm")}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
