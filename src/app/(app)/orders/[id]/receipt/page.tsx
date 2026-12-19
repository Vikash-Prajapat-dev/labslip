import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { PrintButton } from "@/components/print-button";
import { db } from "@/lib/db";
import { findOrder } from "@/lib/orders";
import { ageInDays, shortAge } from "@/lib/ranges";
import { FRONT_DESK } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser(FRONT_DESK);
  const order = await findOrder((await params).id);
  if (!order) notFound();
  const lab = await db.lab.findFirst();
  const t = await getTranslations();
  const format = await getFormatter();
  const tests = order.samples.flatMap((s) => s.orderTests.map((ot) => ot.test));
  const rupees = (paise: number) => format.number(paise / 100, { style: "currency", currency: "INR" });
  // A total is shown only when every test has a price, so it is never too low.
  const total = tests.every((test) => test.pricePaise !== null)
    ? tests.reduce((sum, test) => sum + test.pricePaise!, 0)
    : null;

  return (
    <>
      <div className="flex justify-end print:hidden">
        <PrintButton label={t("common.print")} />
      </div>
      <header className="text-center">
        <h1 className="text-xl font-bold">{lab?.name ?? "LabSlip"}</h1>
        <p className="text-sm">{lab?.address}</p>
      </header>
      <h2 className="font-semibold">
        {t("orders.receipt")} · <span className="font-mono">{order.accessionNo}</span>
      </h2>
      <p className="text-sm">
        {order.patient.name} · {shortAge(ageInDays(order.patient))} · {t(`sex.${order.patient.sex}`)}
        <br />
        {format.dateTime(order.createdAt, { dateStyle: "medium", timeStyle: "short" })}
      </p>
      <table className="w-full text-left text-sm">
        <tbody>
          {tests.map((test) => (
            <tr key={test.id} className="border-t">
              <td className="py-1">{test.name}</td>
              <td className="py-1 text-right">{test.pricePaise === null ? "" : rupees(test.pricePaise)}</td>
            </tr>
          ))}
          {total !== null && (
            <tr className="border-t font-bold">
              <td className="py-1">{t("orders.total")}</td>
              <td className="py-1 text-right">{rupees(total)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );
}
