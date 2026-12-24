import type { Metadata } from "next";
import { getTranslator } from "@/lib/preferences-server";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/guards";
import { getCurrentUser } from "@/server/auth/session";
import { PageHeader } from "@/components/ui/PageHeader";
import { Alert } from "@/components/ui/States";
import { ComplaintWizard } from "@/components/complaint/ComplaintWizard";
import { newComplaintPath, parseSector, sectorComplaintHref } from "@/lib/complaint-sector";
import { MAX_OPEN_PER_PROVIDER } from "@/lib/constants";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("تقديم شكوى", "Submit a complaint") };
}

export default async function NewComplaint({ searchParams }: { searchParams: Promise<{ sector?: string | string[] }> }) {
  const sector = parseSector((await searchParams).sector);
  // A guest who came here (for example from the assistant) signs in and returns to this form, not to the dashboard.
  if (!(await getCurrentUser())) redirect(`/login?next=${encodeURIComponent(sector ? sectorComplaintHref(sector) : newComplaintPath)}`);
  const me = await requireRole("BENEFICIARY");
  const t = await getTranslator();
  const [providers, categories, draft] = await Promise.all([
    db.serviceProvider.findMany({ where: { isActive: true }, select: { id: true, nameAr: true, nameEn: true, sector: true }, orderBy: { nameAr: "asc" } }),
    db.complaintCategory.findMany({ where: { isActive: true }, select: { id: true, nameAr: true, nameEn: true, description: true, descriptionEn: true }, orderBy: { id: "asc" } }),
    db.complaintDraft.findUnique({ where: { userId: me.id } }),
  ]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader crumbs={[{ label: t("شكاواي", "My complaints"), href: "/beneficiary/complaints" }, { label: t("تقديم شكوى", "Submit a complaint") }]} title={t("تقديم شكوى", "Submit a complaint")} description={t("أربع خطوات قصيرة. يمكنك مراجعة جميع البيانات قبل الإرسال.", "Four short steps. You can review everything before you submit.")} />
      <Alert tone="info" className="mb-6">
        {t(`يُشترط أن تكون قد تواصلت مع مقدم الخدمة أولاً ولم تُحل مشكلتك. لا يمكن فتح أكثر من ${MAX_OPEN_PER_PROVIDER} شكاوى مفتوحة ضد مقدم الخدمة نفسه.`, `You must have contacted the service provider first without a resolution. You can have at most ${MAX_OPEN_PER_PROVIDER} open complaints against the same provider.`)}
      </Alert>
      <Alert tone="warning" className="mb-6">
        {t("منصة تدريبية لجهة افتراضية: لا تُدخل بيانات شخصية حقيقية أو مستندات سرية أو شكوى حقيقية. ما تُرسله يراه زوار آخرون يستخدمون الحسابات التجريبية.", "A training platform for a fictional authority: don't enter real personal data, confidential documents or a real complaint. Other visitors using the demo accounts can see what you send.")}
      </Alert>
      <ComplaintWizard initialSector={sector} draft={draft ? { revision: draft.revision, fields: draft.fields ? JSON.parse(draft.fields) : null, updatedAt: draft.updatedAt.toISOString() } : null} providers={providers} categories={categories} />
    </div>
  );
}
