"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText, Field, Input } from "@/components/ui/form";
import { send } from "@/lib/send";

/** Sends one change, shows what went wrong, and refreshes the page. */
function useSave() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(url: string, method: "POST" | "PATCH", body: unknown) {
    setBusy(true);
    const result = await send(url, method, body);
    setBusy(false);
    setError(result.error ?? "");
    if (result.error === undefined) router.refresh();
  }
  return { save, error, busy, setError };
}

export function DeliverButton({ accessionNo }: { accessionNo: string }) {
  const t = useTranslations("report");
  const { save, error, busy } = useSave();
  return (
    <>
      <Button variant="outline" disabled={busy} onClick={() => save(`/api/reports/${accessionNo}/deliver`, "POST", {})}>
        {t("deliver")}
      </Button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

export function AnonymiseButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("patients");
  const { save, error, busy } = useSave();
  return (
    <>
      <Button
        size="sm"
        variant="destructive"
        disabled={busy}
        onClick={() => {
          if (window.confirm(t("confirm", { name }))) {
            save(`/api/patients/${id}/anonymise`, "POST", { confirm: true });
          }
        }}
      >
        {t("remove")}
      </Button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

/** A picture is sent as a data URL and kept in the database. */
function PicturePicker({
  label,
  value,
  onPick,
  onError,
}: {
  label: string;
  value: string | null;
  onPick: (value: string | null) => void;
  onError: (message: string) => void;
}) {
  const t = useTranslations("settings");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Field label={label}>
        <Input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 200_000) return onError(t("tooBig"));
            const reader = new FileReader();
            reader.onload = () => onPick(String(reader.result));
            reader.readAsDataURL(file);
          }}
        />
      </Field>
      {value && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimise */}
          <img src={value} alt="" className="h-14 max-w-48 border object-contain" />
          <Button type="button" size="sm" variant="ghost" onClick={() => onPick(null)}>
            {t("remove")}
          </Button>
        </>
      )}
    </div>
  );
}

type Lab = { name: string; address: string; registrationNo: string; reportFooter: string; logoUrl: string | null };

export function LabForm({ lab }: { lab: Lab }) {
  const t = useTranslations();
  const { save, error, busy, setError } = useSave();
  const [logoUrl, setLogo] = useState(lab.logoUrl);
  return (
    <form
      className="grid gap-3 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = Object.fromEntries(new FormData(event.currentTarget));
        save("/api/lab", "PATCH", { ...form, logoUrl });
      }}
    >
      {(["name", "address", "registrationNo", "reportFooter"] as const).map((key) => (
        <Field key={key} label={t(`settings.${key}`)}>
          <Input name={key} defaultValue={lab[key]} required={key === "name"} />
        </Field>
      ))}
      <PicturePicker label={t("settings.logo")} value={logoUrl} onPick={setLogo} onError={setError} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          {t("common.save")}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  );
}

export function SignatureForm({ user }: { user: { id: string; name: string; signatureUrl: string | null } }) {
  const t = useTranslations("settings");
  const { save, error, setError } = useSave();
  return (
    <div className="rounded-lg border p-4">
      <PicturePicker
        label={t("signatureOf", { name: user.name })}
        value={user.signatureUrl}
        onPick={(signatureUrl) => save(`/api/users/${user.id}`, "PATCH", { signatureUrl })}
        onError={setError}
      />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
