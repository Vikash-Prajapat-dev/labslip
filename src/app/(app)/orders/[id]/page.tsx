import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { findOrder } from "@/lib/orders";
import { ageInDays, shortAge } from "@/lib/ranges";
import { FRONT_DESK, hasRole, REPORT_READERS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser(FRONT_DESK);
  const order = await findOrder((await params).id);
  if (!order) notFound();
  const t = await getTranslations();
  const { patient } = order;

  return (
    <>
      <h1 className="font-mono text-2xl font-bold">{order.accessionNo}</h1>
      <p>
        {patient.name} · {shortAge(ageInDays(patient))} · {t(`sex.${patient.sex}`)} · {patient.phone}
      </p>
      <p className="text-sm text-muted-foreground">
        {t(`status.${order.status}`)} · {t(`priority.${order.priority}`)}
        {order.referringDoctor && ` · ${order.referringDoctor}`}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/orders/${order.id}/labels`}>{t("orders.labels")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/orders/${order.id}/receipt`}>{t("orders.receipt")}</Link>
        </Button>
        {hasRole(user.role, REPORT_READERS) && (
          <Button asChild variant="outline">
            <Link href={`/reports/${order.accessionNo}`}>{t("report.open")}</Link>
          </Button>
        )}
      </div>
      {order.samples.map((sample) => (
        <section key={sample.id} className="rounded-lg border p-4 text-sm">
          <h2 className="font-semibold">
            <span className="font-mono">{sample.barcode}</span> · {t(`sampleTypes.${sample.sampleType}`)} ·{" "}
            {t(`status.${sample.status}`)}
            {sample.rejectReason && ` (${t(`rejectReasons.${sample.rejectReason}`)})`}
          </h2>
          <p className="text-muted-foreground">
            {sample.orderTests.map((ot) => ot.test.name).join(", ") || t("orders.replaced")}
          </p>
        </section>
      ))}
    </>
  );
}
