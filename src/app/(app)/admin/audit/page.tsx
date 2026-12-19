import { getFormatter, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";
import { dayRange } from "@/lib/summaries";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; action?: string }>;
}) {
  await requirePageUser(ADMIN_ONLY);
  const query = await searchParams;
  const range = dayRange(query.from, query.to);
  const action = (query.action ?? "").trim();
  const entries = await db.auditLog.findMany({
    where: { at: { gte: range.gte, lt: range.lt }, ...(action && { action: { startsWith: action } }) },
    orderBy: { at: "desc" },
    take: 300,
    include: { actor: { select: { name: true } } },
  });
  const t = await getTranslations();
  const format = await getFormatter();

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.audit")}</h1>
      <form className="flex flex-wrap items-end gap-2">
        <Field label={t("stats.from")}>
          <Input type="date" name="from" defaultValue={range.from} />
        </Field>
        <Field label={t("stats.to")}>
          <Input type="date" name="to" defaultValue={range.to} />
        </Field>
        <Field label={t("audit.action")}>
          <Input name="action" defaultValue={action} placeholder="report, result, login…" />
        </Field>
        <Button type="submit">{t("stats.show")}</Button>
      </form>
      <p className="text-sm text-muted-foreground">{t("audit.help")}</p>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>
              {[t("audit.time"), t("audit.who"), t("audit.actionColumn"), t("audit.record"), t("audit.address")].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-t align-top">
                <td className="px-3 py-1 whitespace-nowrap">
                  {format.dateTime(entry.at, { dateStyle: "short", timeStyle: "medium" })}
                </td>
                <td className="px-3 py-1">{entry.actor?.name ?? t("audit.system")}</td>
                <td className="px-3 py-1">{entry.action}</td>
                <td className="px-3 py-1 font-mono text-xs" title={JSON.stringify(entry.meta)}>
                  {entry.entity} {entry.entityId}
                </td>
                <td className="px-3 py-1">{entry.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
