import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { demoLogin } from "@/app/actions";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { DEMO_LOGINS, isDemo } from "@/lib/demo";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const t = await getTranslations("login");
  const roles = await getTranslations("roles");
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-6 px-6 py-16">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-primary">{t("title")}</h1>
        <LanguageToggle />
      </div>
      {isDemo() && (
        <section className="flex flex-col gap-2 rounded-lg border p-4">
          <h2 className="font-semibold">{t("demo")}</h2>
          {DEMO_LOGINS.map(({ role }) => (
            <form key={role} action={demoLogin}>
              <input type="hidden" name="role" value={role} />
              <Button type="submit" variant="outline" className="w-full">
                {roles(role)}
              </Button>
            </form>
          ))}
        </section>
      )}
      <LoginForm />
      <Link href="/" className="text-center text-sm text-primary underline">
        {t("about")}
      </Link>
    </main>
  );
}
