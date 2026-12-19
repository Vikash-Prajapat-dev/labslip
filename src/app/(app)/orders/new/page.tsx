import { getTranslations } from "next-intl/server";
import { listPanels } from "@/lib/catalogue";
import { db } from "@/lib/db";
import { FRONT_DESK } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";
import { OrderForm } from "./order-form";

export default async function NewOrderPage() {
  await requirePageUser(FRONT_DESK);
  const t = await getTranslations("orders");
  const [tests, panels] = await Promise.all([
    db.test.findMany({
      where: { active: true },
      select: { id: true, code: true, name: true, pricePaise: true },
      orderBy: { name: "asc" },
    }),
    listPanels(),
  ]);
  return (
    <>
      <h1 className="text-2xl font-bold">{t("new")}</h1>
      <OrderForm tests={tests} panels={panels.map((p) => ({ id: p.id, name: p.name }))} />
    </>
  );
}
