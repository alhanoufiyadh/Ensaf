import { Checklist } from "@/components/ui/Checklist";
import { RESEARCH_CHECKLIST, parseChecklist } from "@/lib/checklists";
import { saveResearchChecklistAction } from "@/server/actions/workflow";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PlayCircle, Printer, XCircle } from "lucide-react";
import { db } from "@/lib/db";
import { GuidanceCard } from "@/components/complaint/GuidanceCard";
import { complaintGuidance } from "@/server/services/guidance";
import { DecisionTimeline } from "@/components/complaint/DecisionTimeline";
import { decisionTimeline } from "@/server/services/decision-timeline";
import { requireRole } from "@/server/auth/guards";
import { getComplaintDetail } from "@/server/services/complaints";
import { cancelInfoRequestAction, startInvestigationAction } from "@/server/actions/workflow";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/Form";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { Alert, EmptyState } from "@/components/ui/States";
import { LinkButton } from "@/components/ui/Button";
import { Journey } from "@/components/complaint/Journey";
import { AttachmentList, ComplaintSummary, ComplaintTitle, DecisionCard, ImplementationList, ReportView, RequestCard, Timeline } from "@/components/complaint/Blocks";
import { DecisionSupportPanel, Section } from "@/components/complaint/Panels";
import { InfoRequestForm, NoteForm, ReportForm, ReviewImplementationForm } from "@/components/complaint/forms";
import { DEFAULT_REQUEST_DAYS } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { refName, personName } from "@/lib/i18n/labels";
import { researcherAssist } from "@/lib/assistant/researcher";
import { ResearcherAssistant } from "@/components/assistant/ResearcherAssistant";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("دراسة الشكوى", "Study complaint") };
}

export default async function ResearcherComplaint({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("RESEARCHER");
  const c = await getComplaintDetail(me, Number((await params).id));
  if (!c) notFound();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const timeline = await decisionTimeline(c.id, "RESEARCHER");
  const guidance = await complaintGuidance("RESEARCHER", me.id, c.id);
  const departments = await db.department.findMany({ where: { isActive: true }, select: { id: true, nameAr: true, nameEn: true }, orderBy: { id: "asc" } });
  const studying = ["UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status);
  const openReq = c.infoRequests.filter((r) => r.status === "OPEN").length;
  const lastReturn = c.committeeReturns.at(-1);
  const r = c.investigationReport;
  const assist = researcherAssist({
    referenceNo: c.referenceNo, subject: c.subject, description: c.description, incidentDate: c.incidentDate, providerReference: c.providerReference,
    providerName: [c.provider.nameAr, c.provider.nameEn ?? c.provider.nameAr], categoryName: [c.category.nameAr, c.category.nameEn ?? c.category.nameAr],
    attachmentCount: c.attachments.length, hasReport: !!r,
    requests: c.infoRequests.map((x) => ({ targetType: x.targetType, status: x.status, question: x.question, responseText: x.responseText, dueDate: x.dueDate })),
  });

  return (
    <>
      <PageHeader
        crumbs={[{ label: t("مساحة العمل", "Workspace"), href: "/researcher" }, { label: c.referenceNo }]}
        title={<ComplaintTitle c={c} visitorLabel={c.beneficiary.isVisitor ? t("مُضافة من زائر", "Visitor-submitted") : undefined} />}
        actions={<LinkButton href={`/print/complaints/${c.id}`} target="_blank" variant="secondary" size="sm" icon={<Printer className="size-4" aria-hidden />}>{t("ملخص للطباعة", "Printable summary")}</LinkButton>}
      />
      <Card className="mb-6"><CardBody><Journey status={c.status} history={c.history} submittedAt={c.submittedAt} implementationDueDate={c.implementationDueDate} /></CardBody></Card>
      {c.status === "ASSIGNED" && (
        <Card className="mb-6">
          <CardBody className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-ink-900">{t("أُسندت إليك هذه الشكوى", "This complaint is assigned to you")}</p>
              <p className="text-sm text-ink-600">{t("راجع البيانات والمستندات، ثم ابدأ الدراسة لتتمكن من طلب الإفادات وكتابة النتائج.", "Review the details and documents, then start the study to request responses and write your findings.")}</p>
            </div>
            <ActionForm action={startInvestigationAction}>
              <input type="hidden" name="complaintId" value={c.id} />
              <SubmitButton><PlayCircle className="size-4" aria-hidden /> {t("بدء الدراسة", "Start study")}</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
      )}
      {["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status) && (
        <details className="mb-6 rounded-lg border border-line bg-surface" open>
          <summary className="cursor-pointer px-5 py-3 font-semibold text-brand-700">{t("مساعد الباحث: ملخص واقتراحات ومسودات", "Researcher assistant: summary, suggestions and drafts")}</summary>
          <div className="border-t border-line p-5"><ResearcherAssistant data={assist} /></div>
        </details>
      )}

      {lastReturn && studying && (
        <Alert tone="warning" title={t("أعادت اللجنة الشكوى لاستكمال الدراسة", "The committee returned the complaint for further study")} className="mb-6"><span dir="auto">{lastReturn.reason}</span></Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Section title={t("بيانات الشكوى", "Complaint information")}>
            <ComplaintSummary c={c} showContact />
            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-ink-500">{t("مستندات الشكوى", "Complaint documents")}</p>
              <AttachmentList items={c.attachments.filter((a) => a.context === "COMPLAINT")} />
            </div>
          </Section>

          <Section id="requests" title={t("طلبات الإفادة", "Response requests")} description={studying ? t("اطلب إفادة مقدم الخدمة أو إدارة داخلية أو معلومات من المستفيد. تنتقل الشكوى تلقائياً إلى «بانتظار الإفادة» حتى تكتمل الردود.", "Ask the provider, an internal department or the beneficiary. The complaint moves to “Awaiting responses” until all replies are in.") : undefined}>
            <div className="space-y-3">
              {c.infoRequests.length === 0 && <EmptyState compact title={t("لا توجد طلبات إفادة", "No response requests")} />}
              {c.infoRequests.map((x) => (
                <RequestCard key={x.id} r={x} beneficiary={c.beneficiary}>
                  {x.status === "OPEN" && studying && (
                    <ConfirmAction action={cancelInfoRequestAction} hidden={{ requestId: x.id }} triggerLabel={t("إلغاء الطلب", "Cancel request")} triggerIcon={<XCircle className="size-4" aria-hidden />} triggerVariant="ghost"
                      title={t("إلغاء طلب الإفادة", "Cancel the response request")} description={t("يُغلق الطلب ولا يمكن الرد عليه بعد ذلك.", "The request is closed and can no longer be answered.")} confirmLabel={t("إلغاء الطلب", "Cancel request")} confirmVariant="danger"
                      reason={{ label: t("سبب الإلغاء", "Reason for cancelling"), required: true }} />
                  )}
                </RequestCard>
              ))}
            </div>
            {studying && (
              <details className="mt-4 rounded-md border border-line" open={c.infoRequests.length === 0}>
                <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-brand-700">+ {t("طلب إفادة جديد", "New response request")}</summary>
                <div className="border-t border-line p-4">
                  <InfoRequestForm complaintId={c.id} providerName={refName(c.provider, locale)} departments={departments} defaultDays={DEFAULT_REQUEST_DAYS} />
                </div>
              </details>
            )}
          </Section>

          {studying ? (
            <Section id="report" title={t("نتائج الدراسة والتوصية", "Findings and recommendation")} description={r?.updatedAt ? `${t("آخر حفظ", "Last saved")} ${fmtDateTime(r.updatedAt, locale)}` : t("احفظ مسودة في أي وقت، ثم ارفعها إلى اللجنة عند اكتمال الإفادات.", "Save a draft at any time, then send it to the committee once all responses are in.")}>
              <ReportForm complaintId={c.id} initial={r ?? undefined} canSubmit={c.status === "UNDER_INVESTIGATION"} openRequests={openReq} />
            </Section>
          ) : (
            (r || c.committeeReturns.length > 0) && <Section title={t("نتائج الدراسة والتوصية", "Findings and recommendation")}><ReportView report={r} returns={c.committeeReturns} /></Section>
          )}

          {c.decision && <Section title={t("القرار", "Decision")}><DecisionCard d={c.decision} printHref={`/print/decisions/${c.id}`} /></Section>}
          {["PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"].includes(c.status) && (
            <Section id="implementation" title={t("تنفيذ القرار", "Implementation")} description={t("تحقق من الأدلة المقدمة قبل اعتماد التنفيذ.", "Check the evidence before approving the implementation.")}>
              <ImplementationList reports={c.implementationReports}>
                {(ir) => ir.status === "SUBMITTED" && c.status === "IMPLEMENTATION_REPORTED" ? <ReviewImplementationForm reportId={ir.id} /> : null}
              </ImplementationList>
            </Section>
          )}
        </div>

        <aside className="space-y-6">
          <GuidanceCard g={guidance} locale={locale} />
          <DecisionSupportPanel complaintId={c.id} providerName={refName(c.provider, locale)} categoryName={refName(c.category, locale)} hrefBase="/researcher/complaints" />
          <Card>
            <CardHeader title={t("قائمة تحقق الدراسة", "Investigation checklist")} />
            <CardBody>
              <Checklist
                items={RESEARCH_CHECKLIST}
                initial={parseChecklist(c.researchChecklist)}
                save={saveResearchChecklistAction.bind(null, c.id)}
                disabled={!["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status)}
                label={t("تُحفظ تلقائيًا ولا تمنع أي خطوة.", "Saved automatically; it doesn't block any step.")}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={t("ملاحظات داخلية", "Internal notes")} />
            <CardBody className="space-y-4">
              {c.notes.map((n) => (
                <div key={n.id} className="text-sm">
                  <p className="text-2xs text-ink-500">{personName(n.author, locale)} · <span className="num">{fmtDateTime(n.createdAt, locale)}</span></p>
                  <p dir="auto" className="mt-0.5 leading-relaxed text-ink-800">{n.body}</p>
                </div>
              ))}
              <NoteForm complaintId={c.id} />
            </CardBody>
          </Card>
          <Section title={t("السجل الزمني", "Timeline")}><Timeline history={c.history} /></Section>
          <DecisionTimeline entries={timeline} locale={locale} />
        </aside>
      </div>
    </>
  );
}
