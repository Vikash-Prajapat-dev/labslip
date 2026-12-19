import { getTranslations } from "next-intl/server";
import { listPanels, listTests } from "@/lib/catalogue";
import { requirePageUser } from "@/lib/session";
import { PanelForm } from "./panel-form";

export default async function PanelsPage() {
  const user = await requirePageUser();
  const t = await getTranslations();
  const panels = await listPanels();
  const isAdmin = user.role === "ADMIN";
  const tests = isAdmin ? (await listTests()).map(({ id, code, name }) => ({ id, code, name })) : [];

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.panels")}</h1>
      {panels.map((panel) => (
        <section key={panel.id} className="rounded-lg border p-4">
          <h2 className="font-semibold">{panel.name}</h2>
          <p className="text-sm text-muted-foreground">{panel.tests.map((test) => test.name).join(", ")}</p>
          {isAdmin && (
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-primary">{t("common.edit")}</summary>
              <PanelForm panel={panel} tests={tests} />
            </details>
          )}
        </section>
      ))}
      {isAdmin && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer font-semibold text-primary">{t("panels.add")}</summary>
          <PanelForm tests={tests} />
        </details>
      )}
    </>
  );
}
