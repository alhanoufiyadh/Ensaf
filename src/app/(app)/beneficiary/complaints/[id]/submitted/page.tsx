import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { requireRole } from "@/server/auth/guards";
import { db } from "@/lib/db";
import { LinkButton } from "@/components/ui/Button";
import { fmtDateTime } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { refName } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("تم استلام الشكوى", "Complaint received") };
}

export default async function Submitted({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("BENEFICIARY");
  const c = await db.complaint.findFirst({ where: { id: Number((await params).id), beneficiaryId: me.id }, include: { provider: true } });
  if (!c) notFound();
  const { locale } = await getPreferences();
  const t = translator(locale);
  return (
    <div className="mx-auto max-w-xl py-8 text-center">
      <CheckCircle2 className="mx-auto size-12 text-brand-600" strokeWidth={1.5} aria-hidden />
      <h1 className="mt-4 text-2xl font-bold">{t("تم استلام شكواك", "Your complaint was received")}</h1>
      <p className="mt-2 text-sm text-ink-600">{t("احتفظ بالرقم المرجعي لمتابعة الشكوى. أرسلنا نسخة منه إلى جوالك وبريدك الإلكتروني.", "Keep this reference number to follow your complaint. We have sent a copy to your mobile and email.")}</p>
      <div className="card mx-auto mt-6 max-w-sm px-6 py-5">
        <p className="text-xs text-ink-500">{t("الرقم المرجعي", "Reference number")}</p>
        <p className="ltr num mt-1 text-2xl font-bold tracking-wide text-brand-800">{c.referenceNo}</p>
        <p className="mt-3 text-xs text-ink-500">{refName(c.provider, locale)} · <span className="num">{fmtDateTime(c.submittedAt, locale)}</span></p>
      </div>
      <div className="mt-6 text-sm text-ink-600">
        <p className="font-semibold text-ink-800">{t("ماذا بعد؟", "What happens next?")}</p>
        <p className="mt-1">{t("يراجع فريق الشكوى بياناتك خلال يومي عمل، ثم تُحال إلى باحث مختص. سنبلغك بكل تحديث.", "The complaints team reviews your details within two working days, then assigns a researcher. We will tell you about every update.")}</p>
      </div>
      <div className="mt-8 flex justify-center gap-3">
        <LinkButton href={`/beneficiary/complaints/${c.id}`}>{t("متابعة الشكوى", "Follow the complaint")}</LinkButton>
        <LinkButton href="/beneficiary" variant="secondary">{t("الرئيسية", "Home")}</LinkButton>
      </div>
    </div>
  );
}
