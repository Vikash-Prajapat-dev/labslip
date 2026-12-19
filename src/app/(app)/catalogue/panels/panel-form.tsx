"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText, Field, Input } from "@/components/ui/form";
import type { PanelDto } from "@/lib/catalogue";
import { send } from "@/lib/send";

export function PanelForm({ panel, tests }: { panel?: PanelDto; tests: PanelDto["tests"] }) {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState("");
  const chosen = new Set(panel?.tests.map((test) => test.id));

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const result = await send(panel ? `/api/panels/${panel.id}` : "/api/panels", panel ? "PATCH" : "POST", {
      name: form.get("name"),
      testIds: form.getAll("testIds"),
    });
    setError(result.error ?? "");
    if (result.error !== undefined) return;
    if (!panel) element.reset();
    router.refresh();
  }

  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-3">
      <Field label={t("panels.name")}>
        <Input name="name" defaultValue={panel?.name} required maxLength={120} />
      </Field>
      <div className="grid max-h-64 gap-1 overflow-y-auto rounded-md border p-2 text-sm sm:grid-cols-2">
        {tests.map((test) => (
          <label key={test.id} className="flex items-center gap-2">
            <input type="checkbox" name="testIds" value={test.id} defaultChecked={chosen.has(test.id)} />
            {test.name} <span className="text-muted-foreground">({test.code})</span>
          </label>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" className="self-start">
        {t("common.save")}
      </Button>
    </form>
  );
}
