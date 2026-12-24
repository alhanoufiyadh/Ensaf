import type { Metadata } from "next";
import { FileQuestion } from "lucide-react";
import { LinkButton } from "@/components/ui/Button";
import { getTranslator } from "@/lib/preferences-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: { absolute: t("الصفحة غير موجودة — إنصاف", "Page not found — Ensaf") } };
}

export default async function NotFound() {
  const t = await getTranslator();
  return (
    <main id="main" className="grid min-h-[70dvh] place-items-center px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-canvas text-ink-500 ring-1 ring-line"><FileQuestion className="size-6" strokeWidth={1.6} aria-hidden /></div>
        <p className="num text-sm font-semibold text-ink-500">404</p>
        <h1 className="mt-1 text-2xl font-bold">{t("الصفحة غير موجودة", "Page not found")}</h1>
        <p className="mt-2 text-sm text-ink-500">{t("ربما نُقلت الصفحة، أو أن الرابط غير صحيح، أو أن السجل غير متاح لك.", "The page may have moved, the link may be wrong, or the record may not be available to you.")}</p>
        <LinkButton href="/" className="mt-6">{t("الصفحة الرئيسية", "Home page")}</LinkButton>
      </div>
    </main>
  );
}
