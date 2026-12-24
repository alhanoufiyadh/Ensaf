import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, DescriptionList } from "@/components/ui/Card";
import { Alert } from "@/components/ui/States";
import { Badge } from "@/components/ui/Badge";
import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { Checklist } from "@/components/ui/Checklist";
import { AttachmentList, RequestCard } from "@/components/complaint/Blocks";
import { Section } from "@/components/complaint/Panels";
import { LegalOpinion } from "@/components/complaint/LegalOpinion";
import { LEGAL_CHECKLIST, parseChecklist } from "@/lib/checklists";
import { saveLegalChecklistAction } from "@/server/actions/workflow";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { SECTORS } from "@/lib/constants";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, subjectOf, personName, descriptionOf } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("مساحة الرأي القانوني", "Legal opinion workspace") };
}

export default async function LegalWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("DEPARTMENT_REP");
  const id = Number((await params).id);
  const where = { id, departmentId: me.departmentId ?? -1 };
  const found = Number.isInteger(id) && id > 0 ? await db.infoRequest.findFirst({ where, select: { id: true, status: true, reviewStartedAt: true } }) : null;
  if (!found) notFound();
  // Opening an open request moves it from "New" to "Under review".
  if (found.status === "OPEN" && !found.reviewStartedAt) await db.infoRequest.update({ where: { id }, data: { reviewStartedAt: new Date() } });
  const r = await db.infoRequest.findFirstOrThrow({
    where,
    include: {
      department: true, provider: true, requestedBy: { select: { fullName: true, fullNameEn: true } }, respondedBy: { select: { fullName: true, fullNameEn: true, jobTitle: true, jobTitleEn: true } }, attachments: { orderBy: { createdAt: "asc" } },
      complaint: {
        include: {
          provider: true, category: true, beneficiary: { select: { fullName: true, fullNameEn: true } },
          attachments: { where: { context: "COMPLAINT" }, orderBy: { createdAt: "asc" } },
          infoRequests: { where: { targetType: "PROVIDER", status: "ANSWERED" }, select: { id: true, responseText: true, respondedAt: true } },
        },
      },
    },
  });
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const c = r.complaint;
  const sectorLabels = Object.fromEntries(SECTORS.map((s) => [s, L.sector(s)]));

  return (
    <>
      <PageHeader
        crumbs={[{ label: t("طلبات الرأي القانوني", "Legal opinion requests"), href: "/department" }, { label: c.referenceNo }]}
        title={<span className="flex flex-wrap items-center gap-2">{t("الرأي القانوني", "Legal opinion")} <span className="ltr num text-ink-500">{c.referenceNo}</span></span>}
        description={<span dir="auto">{subjectOf(c, locale)}</span>}
        actions={r.status === "OPEN" ? <DeadlineBadge dueDate={r.dueDate} /> : <Badge tone={r.status === "ANSWERED" ? "success" : "neutral"}>{r.status === "ANSWERED" ? t("أُرسل الرأي", "Opinion submitted") : L.requestStatus(r.status)}</Badge>}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Case file */}
        <div className="space-y-6 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pe-1">
          <Section title={t("سؤال الباحث", "The researcher's question")}><RequestCard r={r} /></Section>
          <Section title={t("ملف الشكوى", "Complaint file")}>
            <DescriptionList cols={2} items={[
              { label: t("التصنيف", "Category"), value: refName(c.category, locale) },
              { label: t("مقدم الخدمة", "Service provider"), value: `${refName(c.provider, locale)} · ${L.sector(c.provider.sector)}` },
              { label: t("تاريخ الواقعة", "Incident date"), value: <span className="num">{fmtDate(c.incidentDate, locale)}</span> },
              { label: t("تواصل مع مقدم الخدمة", "Contacted the provider"), value: c.providerReference ? <span className="ltr num">{c.providerReference}</span> : t("لم يُذكر رقم بلاغ", "No ticket number given") },
              { label: t("المستفيد", "Beneficiary"), value: personName(c.beneficiary, locale) },
            ]} />
            <p className="mt-4 text-xs font-medium text-ink-500">{t("تفاصيل الشكوى", "Complaint details")}</p>
            <p dir="auto" className="mt-1 whitespace-pre-line text-sm leading-7 text-ink-800">{descriptionOf(c, locale)}</p>
            <p className="mb-2 mt-4 text-xs font-medium text-ink-500">{t("المستندات", "Documents")}</p>
            <AttachmentList compact items={c.attachments} />
            {c.infoRequests.map((p) => (
              <div key={p.id} className="mt-4 rounded-md bg-ink-900/[0.03] px-4 py-3">
                <p className="text-xs font-medium text-ink-500">{t("رد مقدم الخدمة", "Provider's response")} · <span className="num">{p.respondedAt ? fmtDate(p.respondedAt, locale) : ""}</span></p>
                <p dir="auto" className="mt-1 whitespace-pre-line text-sm leading-7 text-ink-800">{p.responseText}</p>
              </div>
            ))}
            <p className="mt-4 text-2xs text-ink-400">{t("طلبه", "Requested by")} {personName(r.requestedBy, locale)} {t("في", "on")} <span className="num">{fmtDateTime(r.createdAt, locale)}</span>. {t("لا تُعرض بيانات التواصل والهوية الخاصة بالمستفيد.", "The beneficiary's contact and identity details are not shown.")}</p>
          </Section>
        </div>

        {/* Opinion */}
        <div className="space-y-6">
          <Card>
            <CardHeader title={t("قائمة التحقق القانونية", "Legal review checklist")} />
            <CardBody>
              <Checklist items={LEGAL_CHECKLIST} initial={parseChecklist(r.checklist)} save={saveLegalChecklistAction.bind(null, r.id)} disabled={r.status !== "OPEN"} label={t("تُحفظ تلقائيًا ولا تمنع الإرسال.", "Saved automatically; it doesn't block sending.")} />
            </CardBody>
          </Card>
          {r.status === "OPEN" ? (
            <Section title={t("صياغة الرأي", "Drafting the opinion")}>
              <LegalOpinion requestId={r.id} draft={r.draftResponse} sector={c.provider.sector} sectorLabels={sectorLabels} />
            </Section>
          ) : r.status === "CANCELLED" ? (
            <Alert tone="warning">{t("أُلغي هذا الطلب ولا يلزم الرد عليه.", "This request was cancelled. No response is needed.")}</Alert>
          ) : null}
        </div>
      </div>
    </>
  );
}
