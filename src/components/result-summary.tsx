// One result as the lab reads it. No "use client": pages and client forms both use it.
import { useFormatter, useTranslations } from "next-intl";
import type { FlagName } from "@/lib/flags";
import type { ResultTest } from "@/lib/results";

export function FlagBadge({ flag }: { flag: FlagName | null }) {
  const t = useTranslations("flags");
  if (!flag || flag === "NORMAL") {
    return <span className="text-xs text-muted-foreground">{t(flag ?? "none")}</span>;
  }
  const tone = flag === "CRITICAL" ? "bg-destructive text-white" : "bg-amber-100 text-amber-900";
  return <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${tone}`}>{t(flag)}</span>;
}

/** The patient's last value for this test, marked when it has moved a lot. */
export function Previous({ test }: { test: ResultTest }) {
  const t = useTranslations("results");
  const format = useFormatter();
  const { previous, delta } = test;
  if (!previous) return null;
  return (
    <span className={delta?.alert ? "font-bold text-destructive" : "text-muted-foreground"}>
      {t("previous", {
        value: `${previous.valueText} ${previous.unit}`.trim(),
        date: format.dateTime(previous.at, { dateStyle: "medium" }),
      })}
      {delta?.percent != null && ` (${delta.percent > 0 ? "+" : ""}${delta.percent}%)`}
      {delta?.alert && ` · ${t("deltaAlert")}`}
    </span>
  );
}

/** One saved version: value, range, who entered it and who signed it. */
export function VersionLine({ version }: { version: ResultTest["versions"][number] }) {
  const t = useTranslations("results");
  const format = useFormatter();
  const when = (at: Date) => format.dateTime(at, { dateStyle: "medium", timeStyle: "short" });
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-semibold">
          {version.valueText} {version.unit}
        </span>
        <FlagBadge flag={version.flag} />
        <span className="text-muted-foreground">
          {version.refText ? t("range", { range: version.refText }) : t("noRange")}
        </span>
      </div>
      {version.comment && <p>{version.comment}</p>}
      {version.reason && <p>{t("correctedBecause", { reason: version.reason })}</p>}
      <p className="text-xs text-muted-foreground">
        {t("enteredBy", { name: version.enteredBy, date: when(version.enteredAt) })}
        {version.verifiedBy &&
          version.verifiedAt &&
          ` · ${t("verifiedBy", { name: version.verifiedBy, date: when(version.verifiedAt) })}`}
      </p>
    </div>
  );
}
