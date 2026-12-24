import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { PreferenceControls } from "@/components/layout/Preferences";
import { GuidePlayer } from "@/components/guide/GuidePlayer";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("دليل استخدام المنصة", "User Guide") };
}

/** Public: anyone can watch the guide, with or without an account. The video language follows the interface and can be switched. */
export default async function GuidePage() {
  const { locale } = await getPreferences();
  const t = translator(locale);
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3"><Link href="/" aria-label={t("إنصاف — الرئيسية", "Ensaf — Home")}><Logo subtitle={false} /></Link><PreferenceControls /></div>
      </header>
      <main id="main" className="mx-auto max-w-4xl space-y-4 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">{t("دليل استخدام المنصة", "User Guide")}</h1>
          <p className="mt-2 text-base leading-7 text-ink-600">{t("جولة قصيرة تشرح كيف تقدّم شكواك وتتابعها حتى إغلاقها، من الواجهة الفعلية للمنصة.", "A short tour of how to submit a complaint and follow it until it is closed, shown on the real platform.")}</p>
        </div>
        <GuidePlayer initial={locale === "en" ? "en" : "ar"} />
        <p><Link href="/" className="link">{t("العودة إلى الرئيسية", "Back to the homepage")}</Link></p>
      </main>
    </>
  );
}
