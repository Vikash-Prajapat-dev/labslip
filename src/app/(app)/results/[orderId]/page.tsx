import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoPrint } from "@/components/no-print";
import { CorrectResult, ResultForm, VerifyButton } from "@/components/result-controls";
import { Previous, VersionLine } from "@/components/result-summary";
import { shortAge } from "@/lib/ranges";
import { orderResults } from "@/lib/results";
import { hasRole, REPORT_READERS, RESULT_ENTRY, VERIFIERS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function OrderResultsPage({ params }: { params: Promise<{ orderId: string }> }) {
  const user = await requirePageUser(RESULT_ENTRY);
  const order = await orderResults((await params).orderId);
  if (!order) notFound();
  const t = await getTranslations();

  return (
    <>
      <NoPrint />
      <h1 className="font-mono text-2xl font-bold">{order.accessionNo}</h1>
      {hasRole(user.role, REPORT_READERS) && (
        <Link href={`/reports/${order.accessionNo}`} className="self-start text-primary underline">
          {t("report.open")}
        </Link>
      )}
      <p>
        {order.patientName} · {shortAge(order.ageDays)} · {t(`sex.${order.sex}`)}
        {order.priority === "URGENT" && <span className="ml-2 text-destructive">{t("priority.URGENT")}</span>}
      </p>
      <ul className="flex flex-col gap-2">
        {order.tests.map((test) => {
          const [current, ...older] = test.versions;
          return (
            <li key={test.orderTestId} aria-label={test.name} className="rounded-lg border p-3 text-sm">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{test.name}</h2>
                <span className="text-muted-foreground">
                  {t(`status.${test.status}`)} · <span className="font-mono">{test.barcode}</span>
                </span>
              </div>
              {current ? (
                <div className="flex flex-col gap-2">
                  <VersionLine version={current} />
                  <Previous test={test} />
                  <div className="flex flex-wrap items-center gap-2">
                    {test.status === "RESULTED" && hasRole(user.role, VERIFIERS) && (
                      <VerifyButton ids={[current.id]} label={t("results.verify")} name={test.name} />
                    )}
                    <CorrectResult key={current.id} test={test} />
                  </div>
                </div>
              ) : test.status === "RECEIVED" || test.status === "IN_PROCESS" ? (
                <ResultForm test={test} />
              ) : null}
              {older.length > 0 && (
                <div className="mt-2 border-l-2 pl-3 text-muted-foreground">
                  <h3 className="font-medium">{t("results.history")}</h3>
                  {older.map((version) => (
                    <div key={version.id} className="mt-1">
                      <span className="text-xs">{t("results.version", { version: version.version })}</span>
                      <VersionLine version={version} />
                    </div>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
