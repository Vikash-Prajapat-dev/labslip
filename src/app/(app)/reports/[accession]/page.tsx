import { toSVG } from "bwip-js/node";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { DeliverButton } from "@/components/admin-controls";
import { PrintButton } from "@/components/print-button";
import { HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { shortAge } from "@/lib/ranges";
import { openReport } from "@/lib/report";
import { REPORT_READERS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ accession: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const user = await requirePageUser(REPORT_READERS);
  const { accession } = await params;
  const asked = Number((await searchParams).v) || undefined;
  const view = await openReport(accession, user.id, asked).catch((error) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });
  const lab = await db.lab.findUnique({ where: { id: "lab" } });
  const t = await getTranslations();
  const format = await getFormatter();
  const when = (at: Date) => format.dateTime(at, { dateStyle: "medium", timeStyle: "short" });
  const { report, patient } = view;
  const checkUrl = report && `${process.env.APP_URL ?? "http://localhost:3004"}/check/${report.code}`;

  return (
    <>
      <style>{"@page { size: A4; margin: 12mm }"}</style>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <h1 className="mr-auto font-mono text-2xl font-bold">{view.accessionNo}</h1>
        {view.current && (
          <>
            <PrintButton label={t("report.print")} />
            {!view.delivered && <DeliverButton accessionNo={view.accessionNo} />}
          </>
        )}
      </div>
      {!view.ready && (
        <p role="status" className="text-destructive print:hidden">
          {t("report.notReady")}
        </p>
      )}
      {view.versions.length > 1 && (
        <nav className="flex flex-wrap gap-3 text-sm print:hidden">
          {view.versions.map((v) => (
            <Link key={v.version} href={`?v=${v.version}`} className="text-primary underline">
              {t("report.version", { version: v.version })} · {when(v.issuedAt)}
            </Link>
          ))}
        </nav>
      )}
      {report && !view.current && (
        <p role="status" className="rounded-md bg-destructive p-2 font-bold text-white print:hidden">
          {t("report.replaced")}
        </p>
      )}

      {report && (
        <article className={`bg-white text-sm text-black ${view.current ? "" : "print:hidden"}`}>
          <table className="w-full border-collapse text-left">
            {/* A table head repeats on every printed page, so each page says whose it is. */}
            <thead>
              <tr>
                <th colSpan={4} className="pb-2 font-normal">
                  <div className="flex items-start gap-3 border-b-2 border-black pb-2">
                    {lab?.logoUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={lab.logoUrl} alt="" className="h-14 max-w-40 object-contain" />
                    )}
                    <div className="mr-auto">
                      <div className="text-xl font-bold">{lab?.name}</div>
                      <div>{lab?.address}</div>
                      <div>
                        {t("settings.registrationNo")}: {lab?.registrationNo}
                      </div>
                    </div>
                    {report.corrected && (
                      <div className="border-2 border-black px-2 py-1 font-bold">{t("report.corrected")}</div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 py-2">
                    <div>
                      {t("orders.patient")}: <b>{patient.name}</b>
                    </div>
                    <div>
                      {t("orders.accession")}: <b className="font-mono">{view.accessionNo}</b>
                    </div>
                    <div>
                      {shortAge(patient.ageDays)} · {t(`sex.${patient.sex}`)}
                    </div>
                    <div>
                      {t("report.ordered")}: {when(view.orderedAt)}
                    </div>
                    <div>{view.referringDoctor && `${t("report.referredBy")}: ${view.referringDoctor}`}</div>
                    <div>
                      {t("report.issued")}: {when(report.issuedAt)}
                    </div>
                    {view.samples.map((s) => (
                      <div key={s.sampleType} className="col-span-2">
                        {t(`sampleTypes.${s.sampleType}`)}
                        {s.collectedAt && ` · ${t("report.collected")}: ${when(s.collectedAt)}`}
                        {s.receivedAt && ` · ${t("report.received")}: ${when(s.receivedAt)}`}
                      </div>
                    ))}
                  </div>
                </th>
              </tr>
              <tr className="border-y border-black">
                <th className="py-1">{t("report.test")}</th>
                <th className="py-1">{t("results.value")}</th>
                <th className="py-1">{t("test.unit")}</th>
                <th className="py-1">{t("report.reference")}</th>
              </tr>
            </thead>
            {report.groups.map((group) => (
              <tbody key={group.department}>
                <tr>
                  <th colSpan={4} className="pt-3 pb-1 font-bold uppercase">
                    {t(`departments.${group.department}`)}
                  </th>
                </tr>
                {group.rows.map((row) => {
                  const abnormal = row.flag && row.flag !== "NORMAL";
                  return (
                    <tr key={row.name} className="break-inside-avoid border-b border-gray-300 align-top">
                      <td className="py-1 pr-2">
                        {row.name}
                        {row.method && <div className="text-xs">{row.method}</div>}
                        {row.comment && <div className="text-xs">{row.comment}</div>}
                        {row.earlier && (
                          <div className="text-xs font-bold">
                            {t("report.earlier", { value: row.earlier.valueText, reason: row.earlier.reason ?? "" })}
                          </div>
                        )}
                      </td>
                      <td className={`py-1 pr-2 ${abnormal ? "font-bold" : ""}`}>
                        {row.valueText}
                        {abnormal && <span className="ml-2">{t(`flags.${row.flag!}`)}</span>}
                      </td>
                      <td className="py-1 pr-2">{row.unit}</td>
                      <td className="py-1">{row.refText}</td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
          <p className="py-2 text-center text-xs">{t("report.end")}</p>
          <div className="flex break-inside-avoid flex-wrap items-end gap-8 pt-4">
            <div className="mr-auto w-28 text-center text-[10px]">
              <div
                className="[&>svg]:mx-auto [&>svg]:h-24 [&>svg]:w-24"
                dangerouslySetInnerHTML={{ __html: toSVG({ bcid: "qrcode", text: checkUrl! }) }}
              />
              {t("report.scan")}
            </div>
            {report.signers.map((signer) => (
              <div key={signer.name} className="text-center">
                {signer.signatureUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={signer.signatureUrl} alt="" className="mx-auto h-14 max-w-48 object-contain" />
                )}
                <div className="border-t border-black px-4 pt-1 font-bold">{signer.name}</div>
                <div>{t(`roles.${signer.role}`)}</div>
              </div>
            ))}
          </div>
          {lab?.reportFooter && <p className="pt-3 text-xs">{lab.reportFooter}</p>}
        </article>
      )}
    </>
  );
}
