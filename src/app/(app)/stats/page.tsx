import { getFormatter, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { ANALYSTS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";
import { rejectedSamples, turnaround, workload } from "@/lib/stats";
import { dayRange } from "@/lib/summaries";

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t">
              {row.map((value, k) => (
                <td key={k} className="px-3 py-2">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requirePageUser(ANALYSTS);
  const query = await searchParams;
  const range = dayRange(query.from, query.to);
  const [tat, days, rejected] = await Promise.all([turnaround(range), workload(range), rejectedSamples(range)]);
  const t = await getTranslations();
  /** 95 -> "1 h 35 min" */
  const duration = (minutes: number) =>
    minutes < 60
      ? t("stats.minutes", { m: minutes })
      : t("stats.hours", { h: Math.floor(minutes / 60), m: minutes % 60 });
  const format = await getFormatter();
  const empty = t("stats.empty");

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.stats")}</h1>
      <form className="flex flex-wrap items-end gap-2">
        <Field label={t("stats.from")}>
          <Input type="date" name="from" defaultValue={range.from} />
        </Field>
        <Field label={t("stats.to")}>
          <Input type="date" name="to" defaultValue={range.to} />
        </Field>
        <Button type="submit">{t("stats.show")}</Button>
        <Button asChild variant="outline">
          <a href={`/api/export/results.csv?from=${range.from}&to=${range.to}`} download>
            {t("stats.export")}
          </a>
        </Button>
      </form>

      <h2 className="font-semibold">{t("stats.tat")}</h2>
      <p className="text-sm text-muted-foreground">{t("stats.tatHelp")}</p>
      <Table
        head={[t("report.test"), t("stats.count"), t("stats.average"), t("stats.median"), t("stats.p90")]}
        rows={tat.map((r) => [r.name, r.count, duration(r.average), duration(r.median), duration(r.p90)])}
        empty={empty}
      />

      <h2 className="font-semibold">{t("stats.workload")}</h2>
      <Table
        head={[t("stats.date"), t("nav.orders"), t("orders.tests"), t("stats.rejected")]}
        rows={days.map((d) => [d.date, d.orders, d.tests, d.rejected])}
        empty={empty}
      />

      <h2 className="font-semibold">{t("stats.rejectedLog")}</h2>
      <Table
        head={[
          t("stats.date"),
          t("orders.accession"),
          t("orders.patient"),
          t("test.sampleType"),
          t("collection.reason"),
          t("stats.collectedBy"),
        ]}
        rows={rejected.map((s) => [
          format.dateTime(s.rejectedAt!, { dateStyle: "medium", timeStyle: "short" }),
          s.order.accessionNo,
          s.order.patient.name,
          t(`sampleTypes.${s.sampleType}`),
          t(`rejectReasons.${s.rejectReason!}`),
          s.collectedBy?.name ?? "",
        ])}
        empty={empty}
      />
    </>
  );
}
