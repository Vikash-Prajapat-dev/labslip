import { getTranslations } from "next-intl/server";
import { ADMIN_ONLY } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";
import { ImportForm } from "./import-form";

export default async function ImportPage() {
  await requirePageUser(ADMIN_ONLY);
  const t = await getTranslations("import");
  return (
    <>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("help")}</p>
      <a href="/catalogue-template.csv" download className="self-start text-sm text-primary underline">
        {t("template")}
      </a>
      <ImportForm />
    </>
  );
}
