import { getTranslations } from "next-intl/server";
import { ADMIN_ONLY } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";
import { TestForm } from "../test-form";

export default async function NewTestPage() {
  await requirePageUser(ADMIN_ONLY);
  const t = await getTranslations("catalogue");
  return (
    <>
      <h1 className="text-2xl font-bold">{t("add")}</h1>
      <TestForm readOnly={false} />
    </>
  );
}
