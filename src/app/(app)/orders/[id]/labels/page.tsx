import { toSVG } from "bwip-js/node";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { findOrder } from "@/lib/orders";
import { ageInDays, shortAge } from "@/lib/ranges";
import { LABEL_PRINTERS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

/** Code 128, stretched to the label's width. The input is one of our own digit strings. */
const barcodeSvg = (text: string) =>
  toSVG({ bcid: "code128", text, height: 9, paddingwidth: 0 }).replace("<svg ", '<svg preserveAspectRatio="none" ');

export default async function LabelsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ layout?: string; sample?: string }>;
}) {
  await requirePageUser(LABEL_PRINTERS);
  const { id } = await params;
  const { layout, sample: only } = await searchParams;
  const order = await findOrder(id);
  if (!order) notFound();
  const t = await getTranslations();
  const format = await getFormatter();
  const sheet = layout === "a4";
  // Rejected tubes are not labelled again.
  const samples = order.samples.filter((s) => (only ? s.barcode === only : s.status !== "REJECTED"));
  const { patient } = order;
  const query = only ? `&sample=${only}` : "";

  return (
    <>
      <style>{sheet ? "@page { size: A4; margin: 10mm 5mm }" : "@page { size: 50mm 25mm; margin: 0 }"}</style>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <h1 className="mr-auto text-2xl font-bold">{t("orders.labels")}</h1>
        <Button asChild variant={sheet ? "outline" : "secondary"}>
          <Link href={`?layout=roll${query}`}>{t("labels.roll")}</Link>
        </Button>
        <Button asChild variant={sheet ? "secondary" : "outline"}>
          <Link href={`?layout=a4${query}`}>{t("labels.a4")}</Link>
        </Button>
        <PrintButton label={t("common.print")} />
      </div>
      <p className="text-sm text-muted-foreground print:hidden">{t("labels.help")}</p>
      <div className={sheet ? "grid grid-cols-[repeat(4,50mm)]" : "flex flex-col gap-2 print:gap-0"}>
        {samples.map((sample) => (
          <div
            key={sample.id}
            lang="en"
            className="flex h-[25mm] w-[50mm] break-inside-avoid flex-col justify-center overflow-hidden border border-dashed bg-white px-[2mm] text-[2.4mm] leading-tight text-black print:border-0"
          >
            <div className="truncate font-bold">{patient.name}</div>
            <div>
              {shortAge(ageInDays(patient))} {patient.sex} · {format.dateTime(order.createdAt, { dateStyle: "medium" })}
              {order.priority === "URGENT" && <b> · URGENT</b>}
            </div>
            <div
              // Scanners need blank space either side of the bars, about 10 bar widths.
              className="my-[0.5mm] h-[9mm] px-[3mm] [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: barcodeSvg(sample.barcode) }}
            />
            <div className="flex justify-between gap-1 font-mono">
              <span>{order.accessionNo}</span>
              <span>{sample.barcode.slice(-2)}</span>
            </div>
            <div className="truncate">{t(`sampleTypes.${sample.sampleType}`)}</div>
          </div>
        ))}
      </div>
    </>
  );
}
