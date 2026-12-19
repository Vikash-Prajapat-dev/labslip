// Finds an order's results, to correct a result or look at its history.
import Link from "next/link";
import { redirect } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { NoPrint } from "@/components/no-print";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { db } from "@/lib/db";
import { RESULT_ENTRY } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePageUser(RESULT_ENTRY);
  const code = ((await searchParams).q ?? "").trim().toUpperCase();
  if (code) {
    const found = await db.order.findFirst({
      where: { OR: [{ accessionNo: code }, { samples: { some: { barcode: code } } }] },
      select: { id: true },
    });
    if (found) redirect(`/results/${found.id}`);
  }
  const recent = await db.order.findMany({
    where: { orderTests: { some: { results: { some: {} } } } },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { patient: { select: { name: true } } },
  });
  const t = await getTranslations();
  const format = await getFormatter();

  return (
    <>
      <NoPrint />
      <h1 className="text-2xl font-bold">{t("nav.results")}</h1>
      <form className="flex max-w-md gap-2">
        <Input name="q" autoFocus autoComplete="off" placeholder={t("results.search")} aria-label={t("results.search")} />
        <Button type="submit">{t("results.find")}</Button>
      </form>
      {code && (
        <p role="status" className="text-destructive">
          {t("results.notFound", { code })}
        </p>
      )}
      <h2 className="font-semibold">{t("results.recent")}</h2>
      <ul className="flex flex-col divide-y rounded-lg border text-sm">
        {recent.map((order) => (
          <li key={order.id} className="flex flex-wrap gap-3 px-3 py-2">
            <Link href={`/results/${order.id}`} className="font-mono text-primary underline">
              {order.accessionNo}
            </Link>
            <span className="mr-auto">{order.patient.name}</span>
            <span>{t(`status.${order.status}`)}</span>
            <span className="text-muted-foreground">{format.dateTime(order.createdAt, { dateStyle: "medium" })}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
