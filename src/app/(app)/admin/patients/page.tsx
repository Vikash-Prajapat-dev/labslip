import { getTranslations } from "next-intl/server";
import { AnonymiseButton } from "@/components/admin-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { normalisePhone } from "@/lib/schemas";
import { requirePageUser } from "@/lib/session";

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ phone?: string }> }) {
  await requirePageUser(ADMIN_ONLY);
  const phone = normalisePhone((await searchParams).phone ?? "");
  const patients =
    phone.length === 10
      ? await db.patient.findMany({
          where: { phone, anonymised: false },
          orderBy: { name: "asc" },
          include: { _count: { select: { orders: true } } },
        })
      : [];
  const t = await getTranslations();

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.patients")}</h1>
      <p className="text-sm text-muted-foreground">{t("patients.help")}</p>
      <form className="flex max-w-md gap-2">
        <Input
          name="phone"
          type="tel"
          defaultValue={phone}
          aria-label={t("orders.patientPhone")}
          placeholder={t("orders.patientPhone")}
        />
        <Button type="submit">{t("common.search")}</Button>
      </form>
      {phone && patients.length === 0 && <p role="status">{t("patients.none")}</p>}
      <ul className="flex flex-col gap-2">
        {patients.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
            <span className="mr-auto">
              <b>{p.name}</b> · {t(`sex.${p.sex}`)} · {t("patients.orders", { count: p._count.orders })}
            </span>
            <Button asChild size="sm" variant="outline">
              <a href={`/api/patients/${p.id}/export`} download>
                {t("patients.export")}
              </a>
            </Button>
            <AnonymiseButton id={p.id} name={p.name} />
          </li>
        ))}
      </ul>
    </>
  );
}
