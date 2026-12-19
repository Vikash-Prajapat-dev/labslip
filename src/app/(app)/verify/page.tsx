import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AutoRefresh } from "@/app/(app)/collection/collection-controls";
import { NoPrint } from "@/components/no-print";
import { VerifyButton } from "@/components/result-controls";
import { Previous, VersionLine } from "@/components/result-summary";
import { shortAge } from "@/lib/ranges";
import { verificationQueue, type ResultTest } from "@/lib/results";
import { VERIFIERS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

/** Anything unusual is signed one at a time, after being read. */
const hasAlert = (test: ResultTest) =>
  test.versions[0].flag === "CRITICAL" || test.versions[0].flag === "ABNORMAL" || Boolean(test.delta?.alert);

export default async function VerifyPage() {
  await requirePageUser(VERIFIERS);
  const orders = await verificationQueue();
  const t = await getTranslations();

  return (
    <>
      <NoPrint />
      <AutoRefresh />
      <h1 className="text-2xl font-bold">{t("nav.verify")}</h1>
      {orders.length === 0 && <p>{t("results.nothingToVerify")}</p>}
      {orders.map((order) => {
        const clear = order.tests.filter((test) => !hasAlert(test)).map((test) => test.versions[0].id);
        return (
          <section key={order.id} aria-label={order.accessionNo} className="rounded-lg border p-4 text-sm">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 className="mr-auto flex flex-wrap gap-2 font-semibold">
                <Link href={`/results/${order.id}`} className="font-mono text-primary underline">
                  {order.accessionNo}
                </Link>
                {order.patientName} · {shortAge(order.ageDays)} · {t(`sex.${order.sex}`)}
                {order.priority === "URGENT" && <span className="text-destructive">{t("priority.URGENT")}</span>}
              </h2>
              {clear.length > 0 && (
                <VerifyButton ids={clear} label={t("results.verifyClear", { count: clear.length })} />
              )}
            </div>
            <ul className="flex flex-col divide-y">
              {order.tests.map((test) => (
                <li
                  key={test.orderTestId}
                  className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-2 ${
                    test.versions[0].flag === "CRITICAL" ? "bg-destructive/5" : ""
                  }`}
                >
                  <div className="w-52 font-medium">{test.name}</div>
                  <div className="mr-auto">
                    <VersionLine version={test.versions[0]} />
                    <Previous test={test} />
                  </div>
                  <VerifyButton ids={[test.versions[0].id]} label={t("results.verify")} name={test.name} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
