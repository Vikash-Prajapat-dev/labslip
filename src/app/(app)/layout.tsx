import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { logout } from "@/app/actions";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { ANALYSTS, BENCH,FRONT_DESK, hasRole, RESULT_ENTRY, SAMPLE_HANDLERS, VERIFIERS } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const t = await getTranslations();
  return (
    <>
      <header className="border-b print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-sm">
          <Link href="/dashboard" className="text-lg font-bold text-primary">
            LabSlip
          </Link>
          <nav className="flex flex-wrap gap-4 font-medium">
            {hasRole(user.role, FRONT_DESK) && <Link href="/orders">{t("nav.orders")}</Link>}
            {hasRole(user.role, SAMPLE_HANDLERS) && <Link href="/collection">{t("nav.collection")}</Link>}
            {hasRole(user.role, BENCH) && <Link href="/worklist">{t("nav.worklist")}</Link>}
            {hasRole(user.role, VERIFIERS) && <Link href="/verify">{t("nav.verify")}</Link>}
            {hasRole(user.role, RESULT_ENTRY) && <Link href="/results">{t("nav.results")}</Link>}
            <Link href="/catalogue">{t("nav.catalogue")}</Link>
            <Link href="/catalogue/panels">{t("nav.panels")}</Link>
            {hasRole(user.role, ANALYSTS) && <Link href="/stats">{t("nav.stats")}</Link>}
            {user.role === "ADMIN" && (
              <>
                <Link href="/admin/users">{t("nav.users")}</Link>
                <Link href="/admin/patients">{t("nav.patients")}</Link>
                <Link href="/admin/report-settings">{t("nav.reportSettings")}</Link>
                <Link href="/admin/audit">{t("nav.audit")}</Link>
              </>
            )}
          </nav>
          <span className="ml-auto text-muted-foreground">
            {user.name} · {t(`roles.${user.role}`)}
          </span>
          <LanguageToggle />
          <form action={logout}>
            <Button type="submit" variant="ghost" size="sm">
              {t("nav.logout")}
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 print:block print:max-w-none print:p-0">{children}</main>
    </>
  );
}
