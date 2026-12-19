import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { logout } from "@/app/actions";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { requirePageUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const t = await getTranslations();
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-sm">
          <Link href="/dashboard" className="text-lg font-bold text-primary">
            LabSlip
          </Link>
          <nav className="flex gap-4 font-medium">
            <Link href="/catalogue">{t("nav.catalogue")}</Link>
            <Link href="/catalogue/panels">{t("nav.panels")}</Link>
            {user.role === "ADMIN" && <Link href="/admin/users">{t("nav.users")}</Link>}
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
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6">{children}</main>
    </>
  );
}
