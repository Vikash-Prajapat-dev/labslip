import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ServiceWorker } from "@/components/service-worker";
import { isDemo } from "@/lib/demo";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing");
  return {
    title: "LabSlip",
    description: t("sub"),
    appleWebApp: { capable: true, title: "LabSlip" },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = { themeColor: "#0F766E" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const demo = isDemo() ? (await getTranslations("demo"))("banner") : null;
  return (
    <html lang={locale}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        {demo && (
          <p role="note" className="bg-amber-200 px-4 py-2 text-center text-sm font-semibold text-slate-900 print:hidden">
            {demo}
          </p>
        )}
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
