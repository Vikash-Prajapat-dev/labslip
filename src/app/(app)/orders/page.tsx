import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { FRONT_DESK } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function OrdersPage() {
  await requirePageUser(FRONT_DESK);
  const t = await getTranslations();
  const format = await getFormatter();
  const orders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { patient: { select: { name: true } } },
  });

  return (
    <>
      <div className="flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">{t("nav.orders")}</h1>
        <Button asChild>
          <Link href="/orders/new">{t("orders.new")}</Link>
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t("orders.latest")}</p>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>
              {(["accession", "patient", "status", "priority", "created"] as const).map((key) => (
                <th key={key} className="px-3 py-2 font-medium">
                  {t(`orders.${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-t">
                <td className="px-3 py-2 font-mono">
                  <Link href={`/orders/${order.id}`} className="text-primary underline">
                    {order.accessionNo}
                  </Link>
                </td>
                <td className="px-3 py-2">{order.patient.name}</td>
                <td className="px-3 py-2">{t(`status.${order.status}`)}</td>
                <td className={order.priority === "URGENT" ? "px-3 py-2 font-bold text-destructive" : "px-3 py-2"}>
                  {t(`priority.${order.priority}`)}
                </td>
                <td className="px-3 py-2">
                  {format.dateTime(order.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
