import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/lib/session";

export default async function DashboardPage() {
  const user = await requirePageUser();
  const t = await getTranslations("dashboard");
  return (
    <>
      <h1 className="text-2xl font-bold">{t("welcome", { name: user.name })}</h1>
      <p className="text-muted-foreground">{t("note")}</p>
    </>
  );
}
