"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText, Input, Select } from "@/components/ui/form";
import { REJECT_REASONS } from "@/lib/schemas";
import { send } from "@/lib/send";
import { canMove, type StatusName } from "@/lib/workflow";

/** A barcode scanner types the code and presses Enter. */
export function ScanBox() {
  const t = useTranslations("collection");
  const router = useRouter();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
        router.push(code ? `/collection?code=${encodeURIComponent(code)}` : "/collection");
      }}
    >
      <Input
        name="code"
        autoFocus
        autoComplete="off"
        placeholder={t("scan")}
        aria-label={t("scan")}
        className="max-w-sm"
      />
    </form>
  );
}

export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 10_000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

export function SampleActions({
  barcode,
  status,
  canRecollect,
  hasResults,
}: {
  barcode: string;
  status: StatusName;
  canRecollect: boolean;
  /** Once results exist the sample can no longer be rejected. */
  hasResults: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: "collect" | "receive" | "reject" | "recollect") {
    setBusy(true);
    const result = await send(`/api/samples/${barcode}/${action}`, "POST", action === "reject" ? { reason } : {});
    setBusy(false);
    setError(result.error ?? "");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canMove(status, "COLLECTED") && (
        <Button size="sm" disabled={busy} onClick={() => run("collect")}>
          {t("collection.collect")}
        </Button>
      )}
      {canMove(status, "RECEIVED") && (
        <Button size="sm" disabled={busy} onClick={() => run("receive")}>
          {t("collection.receive")}
        </Button>
      )}
      {canMove(status, "REJECTED") && !hasResults && (
        <>
          <Select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label={t("collection.reason")}
            className="h-8 w-44"
          >
            <option value="">{t("collection.reason")}</option>
            {REJECT_REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`rejectReasons.${r}`)}
              </option>
            ))}
          </Select>
          <Button size="sm" variant="destructive" disabled={busy || !reason} onClick={() => run("reject")}>
            {t("collection.reject")}
          </Button>
        </>
      )}
      {canRecollect && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run("recollect")}>
          {t("collection.recollect")}
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
