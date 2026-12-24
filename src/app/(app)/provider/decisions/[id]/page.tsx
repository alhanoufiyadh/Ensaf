import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/server/auth/guards";
import { getComplaintDetail } from "@/server/services/complaints";
import { PageHeader } from "@/components/ui/PageHeader";
import { Alert } from "@/components/ui/States";
import { ComplaintTitle, DecisionCard, ImplementationList } from "@/components/complaint/Blocks";
import { Section } from "@/components/complaint/Panels";
import { ImplementationForm } from "@/components/complaint/forms";
import { dueText, fmtDate } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { refName, personName, descriptionOf } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("تنفيذ القرار", "Implement decision") };
}

export default async function ProviderDecision({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("PROVIDER_REP");
  const c = await getComplaintDetail(me, Number((await params).id));
  if (!c || !c.decision || c.decision.outcome === "DISMISSED") notFound();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const due = c.status === "PENDING_IMPLEMENTATION" && c.implementationDueDate ? dueText(c.implementationDueDate, new Date(), locale) : null;
  const lastRejected = c.implementationReports.findLast((r) => r.status === "REJECTED");
  return (
    <>
      <PageHeader crumbs={[{ label: t("القرارات والتنفيذ", "Decisions and implementation"), href: "/provider/decisions" }, { label: c.decision.decisionNo }]} title={<ComplaintTitle c={c} />} />
      {due && (
        <Alert tone={due.overdue ? "danger" : "warning"} title={`${t("مهلة التنفيذ:", "Implementation deadline:")} ${fmtDate(c.implementationDueDate, locale)}`} className="mb-6">
          {c.implementationDueDate && <DeadlineBadge dueDate={c.implementationDueDate} />}
          {lastRejected && c.status === "PENDING_IMPLEMENTATION" && <span className="mt-1 block">{t("رُفض البلاغ السابق:", "The previous report was rejected:")} <span dir="auto">{lastRejected.reviewNote}</span></span>}
        </Alert>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          <Section title={t("القرار", "Decision")}><DecisionCard d={c.decision} /></Section>
          <Section title={t("بيانات الشكوى", "Complaint information")}>
            <p className="text-sm text-ink-600">{t("المستفيد:", "Beneficiary:")} <span className="font-medium text-ink-900">{personName(c.beneficiary, locale)}</span> · {refName(c.category, locale)} · {t("تاريخ الواقعة", "Incident date")} <span className="num">{fmtDate(c.incidentDate, locale)}</span></p>
            <p dir="auto" className="mt-3 whitespace-pre-line text-sm leading-7 text-ink-800">{descriptionOf(c, locale)}</p>
          </Section>
        </div>
        <aside className="space-y-6">
          {c.status === "PENDING_IMPLEMENTATION" && <Section title={t("الإبلاغ عن التنفيذ", "Report implementation")} description={t("أرفق ما يثبت تنفيذ الإجراء المطلوب. يتحقق منه الباحث قبل إغلاق الشكوى.", "Attach evidence that the required action was carried out. The researcher verifies it before the complaint is closed.")}><ImplementationForm complaintId={c.id} /></Section>}
          <Section title={t("بلاغات التنفيذ", "Implementation reports")}><ImplementationList reports={c.implementationReports} /></Section>
        </aside>
      </div>
    </>
  );
}
