import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  const t = await getTranslations("home");
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-6 py-16">
      <h1 className="text-3xl font-bold text-primary">{t("title")}</h1>
      <p className="text-lg">{t("tagline")}</p>
      <p className="text-muted-foreground">{t("status")}</p>
      <Button asChild className="self-start">
        <Link href="/login">{t("login")}</Link>
      </Button>
    </main>
  );
}
