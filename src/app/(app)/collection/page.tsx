import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { ageInDays, shortAge } from "@/lib/ranges";
import { SAMPLE_HANDLERS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";
import { AutoRefresh, SampleActions, ScanBox } from "./collection-controls";

const include = {
  order: { include: { patient: true } },
  orderTests: { include: { test: true, _count: { select: { results: true } } } },
} as const;

export default async function CollectionPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  await requirePageUser(SAMPLE_HANDLERS);
  const t = await getTranslations();
  const code = ((await searchParams).code ?? "").trim().toUpperCase();

  // A scanned barcode gives one tube; a typed accession number gives all of the order's tubes.
  const scanned = code
    ? await db.sample.findMany({
        where: { OR: [{ barcode: code }, { order: { accessionNo: code } }] },
        include,
        orderBy: { barcode: "asc" },
      })
    : [];
  // Still to do: collect, receive, or collect again after a rejection.
  const pending = await db.sample.findMany({
    where: {
      OR: [{ status: { in: ["ORDERED", "COLLECTED"] } }, { status: "REJECTED", orderTests: { some: {} } }],
    },
    include,
    // URGENT sorts after ROUTINE in the database's list, so descending puts it first.
    orderBy: [{ order: { priority: "desc" } }, { order: { createdAt: "asc" } }],
    take: 100,
  });

  const card = (sample: (typeof pending)[number]) => (
    <li key={sample.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
      <div className="mr-auto">
        <div className="font-semibold">
          {sample.order.patient.name} · {shortAge(ageInDays(sample.order.patient))} ·{" "}
          {t(`sex.${sample.order.patient.sex}`)}
          {sample.order.priority === "URGENT" && (
            <span className="ml-2 text-destructive">{t("priority.URGENT")}</span>
          )}
        </div>
        <div>
          <span className="font-mono">{sample.barcode}</span> · {t(`sampleTypes.${sample.sampleType}`)} ·{" "}
          {t(`status.${sample.status}`)}
          {sample.rejectReason && ` (${t(`rejectReasons.${sample.rejectReason}`)})`}
        </div>
        <div className="text-muted-foreground">
          {sample.orderTests.map((ot) => ot.test.name).join(", ") || t("orders.replaced")}
        </div>
        <Link href={`/orders/${sample.orderId}/labels?sample=${sample.barcode}`} className="text-primary underline">
          {t("collection.label")}
        </Link>
      </div>
      <SampleActions
        barcode={sample.barcode}
        status={sample.status}
        canRecollect={sample.status === "REJECTED" && sample.orderTests.length > 0}
        hasResults={sample.orderTests.some((ot) => ot._count.results > 0)}
      />
    </li>
  );

  return (
    <>
      <AutoRefresh />
      <h1 className="text-2xl font-bold">{t("nav.collection")}</h1>
      <ScanBox key={code} />
      {code && (
        <section aria-label={t("collection.scanned")} className="flex flex-col gap-2">
          <h2 className="font-semibold">{t("collection.scanned")}</h2>
          {scanned.length === 0 ? (
            <p role="status" className="text-destructive">
              {t("collection.notFound", { code })}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">{scanned.map(card)}</ul>
          )}
        </section>
      )}
      <h2 className="font-semibold">{t("collection.pending", { count: pending.length })}</h2>
      <ul className="flex flex-col gap-2">{pending.map(card)}</ul>
    </>
  );
}
