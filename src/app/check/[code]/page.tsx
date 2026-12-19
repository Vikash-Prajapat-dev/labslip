// Public: what the QR code on a printed report opens. No patient or result data.
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { allowCheck } from "@/lib/check-limit";
import { checkReport } from "@/lib/report";

export default async function CheckPage({ params }: { params: Promise<{ code: string }> }) {
  const t = await getTranslations("check");
  const caller = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const allowed = allowCheck(caller);
  const found = allowed ? await checkReport((await params).code) : null;

  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-12 text-center">
      <h1 className="text-2xl font-bold text-primary">LabSlip</h1>
      <p role="status" className="rounded-lg border p-4 text-lg font-semibold">
        {!allowed ? t("tooMany") : !found ? t("unknown") : t(found.status, { date: found.issuedOn })}
      </p>
      <p className="text-sm text-muted-foreground">{t("note")}</p>
      <LanguageToggle />
    </main>
  );
}
