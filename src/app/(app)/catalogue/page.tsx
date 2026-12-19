import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { listTests } from "@/lib/catalogue";
import { DEPARTMENTS } from "@/lib/schemas";
import { requirePageUser } from "@/lib/session";

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; department?: string }>;
}) {
  const user = await requirePageUser();
  const t = await getTranslations();
  const { q = "", department = "" } = await searchParams;
  const needle = q.trim().toLowerCase();
  const tests = (await listTests()).filter(
    (test) =>
      (!department || test.department === department) && `${test.code} ${test.name}`.toLowerCase().includes(needle),
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">{t("nav.catalogue")}</h1>
        {user.role === "ADMIN" && (
          <>
            <Button asChild variant="outline">
              <Link href="/catalogue/import">{t("catalogue.import")}</Link>
            </Button>
            <Button asChild>
              <Link href="/catalogue/tests/new">{t("catalogue.add")}</Link>
            </Button>
          </>
        )}
      </div>
      <form className="flex flex-wrap gap-2">
        <Input
          name="q"
          defaultValue={q}
          placeholder={t("catalogue.search")}
          aria-label={t("catalogue.search")}
          className="max-w-xs"
        />
        <Select name="department" defaultValue={department} aria-label={t("test.department")} className="max-w-56">
          <option value="">{t("catalogue.allDepartments")}</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {t(`departments.${d}`)}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          {t("common.search")}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">{t("catalogue.count", { count: tests.length })}</p>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>
              {(["code", "name", "department", "sampleType", "unit", "ranges"] as const).map((key) => (
                <th key={key} className="px-3 py-2 font-medium">
                  {t(`test.${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tests.map((test) => (
              <tr key={test.id} className="border-t">
                <td className="px-3 py-2 font-mono">{test.code}</td>
                <td className="px-3 py-2">
                  <Link href={`/catalogue/tests/${test.id}`} className="font-medium text-primary underline">
                    {test.name}
                  </Link>
                  {!test.active && <span className="ml-2 text-muted-foreground">({t("common.inactive")})</span>}
                </td>
                <td className="px-3 py-2">{t(`departments.${test.department}`)}</td>
                <td className="px-3 py-2">{t(`sampleTypes.${test.sampleType}`)}</td>
                <td className="px-3 py-2">{test.unit}</td>
                <td className="px-3 py-2">{test.ranges.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
