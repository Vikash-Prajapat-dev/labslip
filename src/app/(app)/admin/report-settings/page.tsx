import { getTranslations } from "next-intl/server";
import { LabForm, SignatureForm } from "@/components/admin-controls";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";

export default async function ReportSettingsPage() {
  await requirePageUser(ADMIN_ONLY);
  const lab = await db.lab.findUnique({ where: { id: "lab" } });
  const signers = await db.user.findMany({
    where: { role: "VERIFIER", active: true },
    select: { id: true, name: true, signatureUrl: true },
    orderBy: { name: "asc" },
  });
  const t = await getTranslations();

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.reportSettings")}</h1>
      <LabForm
        lab={{
          name: lab?.name ?? "",
          address: lab?.address ?? "",
          registrationNo: lab?.registrationNo ?? "",
          reportFooter: lab?.reportFooter ?? "",
          logoUrl: lab?.logoUrl ?? null,
        }}
      />
      <h2 className="font-semibold">{t("settings.signatures")}</h2>
      {signers.map((signer) => (
        <SignatureForm key={signer.id} user={signer} />
      ))}
    </>
  );
}
