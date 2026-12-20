// The public landing page (SPEC.md section 11). It reads no data, so it works on any host.
import { toSVG } from "bwip-js/node";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";

const STUDY = "https://westgard.com/blog/error-rates-in-an-indian-clinical-laboratory.html";

const EXAMPLE = [
  { test: "Haemoglobin", value: "13.6 g/dL", range: "13.0 – 17.0", high: false },
  { test: "Fasting glucose", value: "168 mg/dL", range: "70 – 100", high: true },
  { test: "Creatinine", value: "0.9 mg/dL", range: "0.7 – 1.3", high: false },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold text-primary">{title}</h2>
      {children}
    </section>
  );
}

export default async function LandingPage() {
  const t = await getTranslations("landing");
  const repo = process.env.REPO_URL || "https://github.com/Vikash-Prajapat-dev/labslip";
  const demoUrl = process.env.DEMO_URL || "/login";
  const barcode = toSVG({ bcid: "code128", text: "261213004201", height: 9, paddingwidth: 0 }).replace(
    "<svg ",
    '<svg preserveAspectRatio="none" aria-hidden="true" ',
  );

  return (
    <>
      <header className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
        <span className="mr-auto text-xl font-bold text-primary">LabSlip</span>
        <LanguageToggle />
        <Button asChild variant="outline" size="sm">
          <Link href="/login" prefetch={false}>
            {t("login")}
          </Link>
        </Button>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-14 px-4 pb-12">
        <section className="grid items-center gap-8 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h1 className="text-4xl font-bold leading-tight text-primary">{t("title")}</h1>
            <p className="text-lg">{t("sub")}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <a href={demoUrl}>{t("demo")}</a>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#install">{t("install")}</a>
              </Button>
            </div>
          </div>

          <div className="flex min-w-0 flex-col items-start gap-3 rounded-xl bg-accent p-4">
            <p className="text-sm font-semibold text-accent-foreground">{t("invented")}</p>
            <div
              role="img"
              aria-label={t("exampleLabel")}
              lang="en"
              className="w-52 rounded border bg-white px-3 py-2 text-xs text-black"
            >
              <div className="font-bold">Meera Testwala</div>
              <div>34y F · LS-261213-0042</div>
              <div className="my-1 h-10 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: barcode }} />
              <div className="font-mono">261213004201</div>
            </div>
            <div className="w-full overflow-x-auto rounded border bg-white p-3">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{t("exampleReport")}</caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-1 pr-2">{t("test")}</th>
                    <th className="py-1 pr-2">{t("result")}</th>
                    <th className="py-1">{t("range")}</th>
                  </tr>
                </thead>
                <tbody>
                  {EXAMPLE.map((row) => (
                    <tr key={row.test} className="border-b last:border-0">
                      <td lang="en" className="py-1 pr-2">
                        {row.test}
                      </td>
                      <td className={row.high ? "py-1 pr-2 font-bold text-destructive" : "py-1 pr-2"}>
                        {row.value}
                        {row.high && <span className="ml-1">↑ {t("high")}</span>}
                      </td>
                      <td className="py-1">{row.range}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <Section title={t("problemTitle")}>
          <p>{t("problem")}</p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold">{t("labelling")}</h3>
              <p>
                <strong className="mr-2 text-3xl text-primary">44</strong>
                {t("wrongPatient")}
              </p>
              <p>
                <strong className="mr-2 text-3xl text-primary">69</strong>
                {t("handwriting")}
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold">{t("transcription")}</h3>
              <p>
                <strong className="mr-2 text-3xl text-primary">112</strong>
                {t("copied")}
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("limit")}{" "}
            <a href={STUDY} className="text-primary underline">
              {t("source")}
            </a>
          </p>
        </Section>

        <Section title={t("howTitle")}>
          <ol className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {([1, 2, 3, 4] as const).map((n) => (
              <li key={n} className="rounded-lg border p-4">
                <span aria-hidden="true" className="text-2xl font-bold text-primary">
                  {n}
                </span>
                <h3 className="font-semibold">{t(`step${n}`)}</h3>
                <p className="text-sm text-muted-foreground">{t(`step${n}Text`)}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section title={t("featuresTitle")}>
          <ul className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {([1, 2, 3, 4, 5, 6] as const).map((n) => (
              <li key={n} className="rounded-lg border p-4">
                <h3 className="font-semibold">{t(`f${n}`)}</h3>
                <p className="text-sm text-muted-foreground">{t(`f${n}Text`)}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t("whomTitle")}>
          <ul className="flex flex-wrap gap-3">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="rounded-full bg-accent px-4 py-2 font-medium text-accent-foreground">
                {t(`whom${n}`)}
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t("privacyTitle")}>
          <p>{t("privacyText")}</p>
        </Section>

        <div id="install">
          <Section title={t("installTitle")}>
            <p>{t("installNeeds")}</p>
            <pre lang="en" tabIndex={0} className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-sm text-slate-100">
              <code>{`git clone ${repo}.git labslip && cd labslip\ncp .env.example .env\ndocker compose up -d`}</code>
            </pre>
            <p className="text-sm text-muted-foreground">{t("installNote")}</p>
            <a href={`${repo}/blob/main/ADMIN_GUIDE.md`} className="self-start text-primary underline">
              {t("guide")}
            </a>
          </Section>
        </div>

        <Section title={t("faqTitle")}>
          <div className="flex flex-col gap-2">
            {([1, 2, 3, 4] as const).map((n) => (
              <details key={n} className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">{t(`q${n}`)}</summary>
                <p className="pt-2">{t(`a${n}`)}</p>
              </details>
            ))}
          </div>
        </Section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-sm">
          <a href={repo} className="text-primary underline">
            {t("code")}
          </a>
          <a href={`${repo}/blob/main/LICENSE`} className="text-primary underline">
            {t("licence")}
          </a>
          <span className="text-muted-foreground">{t("contact")}</span>
        </div>
      </footer>
    </>
  );
}
