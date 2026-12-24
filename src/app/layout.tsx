import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { PreferencesProvider } from "@/components/layout/Preferences";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = translator((await getPreferences()).locale);
  return {
    title: { default: t("إنصاف — منصة إدارة شكاوى المستفيدين", "Ensaf — Complaints Management Platform"), template: t("%s | إنصاف", "%s | Ensaf") },
    description: t("منصة إلكترونية لتقديم الشكاوى ضد مقدمي الخدمات ومتابعتها حتى الإغلاق. مشروع تدريبي لجهة افتراضية.", "Submit complaints about service providers and track them through resolution. A training project for a fictional organization."),
  };
}

export const viewport: Viewport = { themeColor: "#063a2b" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, theme } = await getPreferences();
  const t = translator(locale);
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} data-theme={theme} className={plex.variable} suppressHydrationWarning>
      <body className="min-h-dvh font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:shadow-pop">
          {t("تخطَّ إلى المحتوى", "Skip to content")}
        </a>
        <PreferencesProvider locale={locale} theme={theme}><ToastProvider>{children}</ToastProvider></PreferencesProvider>
      </body>
    </html>
  );
}
