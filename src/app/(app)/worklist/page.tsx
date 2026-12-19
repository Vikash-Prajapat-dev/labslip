import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AutoRefresh } from "@/app/(app)/collection/collection-controls";
import { NoPrint } from "@/components/no-print";
import { ResultForm } from "@/components/result-controls";
import { VersionLine } from "@/components/result-summary";
import { shortAge } from "@/lib/ranges";
import { worklist, worklistCounts } from "@/lib/results";
import { BENCH } from "@/lib/roles";
import { DEPARTMENTS } from "@/lib/schemas";
import { requirePageUser } from "@/lib/session";

export default async function WorklistPage({ searchParams }: { searchParams: Promise<{ department?: string }> }) {
  await requirePageUser(BENCH);
  const asked = (await searchParams).department;
  const counts = await worklistCounts(DEPARTMENTS);
  // Without a choice, open the first department that has work.
  const department =
    DEPARTMENTS.find((d) => d === asked) ?? DEPARTMENTS[Math.max(0, counts.findIndex((n) => n > 0))];
  const orders = await worklist(department);
  const t = await getTranslations();

  return (
    <>
      <NoPrint />
      <AutoRefresh />
      <h1 className="text-2xl font-bold">{t("nav.worklist")}</h1>
      <nav className="flex flex-wrap gap-2 text-sm">
        {DEPARTMENTS.map((d, i) => (
          <Link
            key={d}
            href={`/worklist?department=${d}`}
            aria-current={d === department ? "page" : undefined}
            className={`rounded-md border px-3 py-1.5 ${d === department ? "bg-primary text-primary-foreground" : ""}`}
          >
            {t(`departments.${d}`)} ({counts[i]})
          </Link>
        ))}
      </nav>
      <p className="text-sm text-muted-foreground">{t("results.worklistHelp")}</p>
      {orders.length === 0 && <p>{t("results.nothing")}</p>}
      {orders.map((order) => (
        <section key={order.id} aria-label={order.accessionNo} className="rounded-lg border p-4 text-sm">
          <h2 className="mb-2 flex flex-wrap gap-2 font-semibold">
            <Link href={`/results/${order.id}`} className="font-mono text-primary underline">
              {order.accessionNo}
            </Link>
            {order.patientName} · {shortAge(order.ageDays)} · {t(`sex.${order.sex}`)}
            {order.priority === "URGENT" && <span className="text-destructive">{t("priority.URGENT")}</span>}
          </h2>
          <ul className="flex flex-col divide-y">
            {order.tests.map((test) => (
              <li key={test.orderTestId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <div className="w-52">
                  <div className="font-medium">{test.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {test.rangeText ? t("results.range", { range: test.rangeText }) : t("results.noRange")}
                  </div>
                </div>
                {test.versions[0] ? <VersionLine version={test.versions[0]} /> : <ResultForm test={test} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
