"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { FlagBadge } from "@/components/result-summary";
import { Button } from "@/components/ui/button";
import { ErrorText, Input } from "@/components/ui/form";
import { flagFor, readValue } from "@/lib/flags";
import type { ResultTest } from "@/lib/results";
import { send } from "@/lib/send";

/** Type, press Enter, and the cursor moves to the next empty result. */
export function ResultForm({ test, onDone }: { test: ResultTest; onDone?: () => void }) {
  const t = useTranslations("results");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const current = test.versions[0];
  const [value, setValue] = useState(current?.valueText ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const typed = value.trim();
  const unreadable = test.numeric && typed !== "" && !readValue(typed);
  const expected = !test.numeric ? test.range?.text : null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !typed) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    const result = await send("/api/results", "POST", {
      orderTestId: test.orderTestId,
      value: typed,
      comment: String(data.get("comment") ?? ""),
      previousVersion: current?.version ?? 0,
      reason: String(data.get("reason") ?? ""),
    });
    setBusy(false);
    setError(result.error ?? "");
    if (result.error) return;
    const all = Array.from(document.querySelectorAll<HTMLInputElement>("[data-result-value]"));
    all[all.indexOf(input.current!) + 1]?.focus();
    onDone?.();
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <Input
        ref={input}
        data-result-value
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={`${t("value")}: ${test.name}`}
        aria-invalid={unreadable}
        autoComplete="off"
        list={expected ? `expected-${test.orderTestId}` : undefined}
        className={`w-32 ${unreadable ? "border-destructive" : ""}`}
      />
      {expected && (
        <datalist id={`expected-${test.orderTestId}`}>
          <option value={expected} />
        </datalist>
      )}
      <span className="w-16 text-muted-foreground">{test.unit}</span>
      <span className="w-20">{typed && !unreadable && <FlagBadge flag={flagFor(typed, test.range)} />}</span>
      <Input
        name="comment"
        defaultValue={current?.comment ?? ""}
        placeholder={t("comment")}
        aria-label={`${t("comment")}: ${test.name}`}
        className="w-48"
      />
      {current && (
        <Input
          name="reason"
          required
          minLength={3}
          placeholder={t("reason")}
          aria-label={t("reason")}
          className="w-64"
        />
      )}
      <Button type="submit" size="sm" variant="outline" disabled={busy || !typed || unreadable}>
        {t("save")}
      </Button>
      {onDone && (
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

/** A correction is a new version, so it asks for the reason. */
export function CorrectResult({ test }: { test: ResultTest }) {
  const t = useTranslations("results");
  const [open, setOpen] = useState(false);
  if (open) return <ResultForm test={test} onDone={() => setOpen(false)} />;
  return (
    <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
      {t("correct")}
    </Button>
  );
}

export function VerifyButton({
  ids,
  label,
  name,
}: {
  ids: string[];
  label: string;
  /** Says which test, for screen readers, when the button is one of many. */
  name?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError("");
    for (const id of ids) {
      const result = await send(`/api/results/${id}/verify`, "POST", {});
      if (result.error) {
        setError(result.error);
        break;
      }
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" disabled={busy} onClick={run} aria-label={name ? `${label}: ${name}` : undefined}>
        {label}
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
