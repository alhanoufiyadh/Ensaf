import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Ban, CheckCircle2, Lock, PlayCircle, Printer } from "lucide-react";
import { db } from "@/lib/db";
import { GuidanceCard } from "@/components/complaint/GuidanceCard";
import { complaintGuidance } from "@/server/services/guidance";
import { DecisionTimeline } from "@/components/complaint/DecisionTimeline";
import { decisionTimeline } from "@/server/services/decision-timeline";
import { requireRole } from "@/server/auth/guards";
import { getComplaintDetail } from "@/server/services/complaints";
import { recommendResearchers, RECOMMENDATION_RULE, RECOMMENDATION_RULE_EN } from "@/server/services/recommend";
import { closeComplaintAction, rejectComplaintAction, startScreeningAction } from "@/server/actions/workflow";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { ActionForm, SubmitButton } from "@/components/ui/Form";
import { Alert } from "@/components/ui/States";
import { LinkButton } from "@/components/ui/Button";
import { Journey } from "@/components/complaint/Journey";
import { AttachmentList, ComplaintSummary, ComplaintTitle, DecisionCard, ImplementationList, ReportView, RequestCard, Timeline } from "@/components/complaint/Blocks";
import { AssignmentHistory, DecisionSupportPanel, Section } from "@/components/complaint/Panels";
import { AssignForm, NoteForm, SendForImplementationForm } from "@/components/complaint/forms";
import { DEFAULT_IMPLEMENTATION_DAYS, outcomeNeedsAction } from "@/lib/constants";
import { REASSIGNABLE, type Status } from "@/server/workflow/transitions";
import { fmtDateTime } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, personName } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("إدارة الشكوى", "Manage complaint") };
}

export default async function AdminComplaint({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("ADMIN");
  const c = await getComplaintDetail(me, Number((await params).id));
  if (!c) notFound();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const timeline = await decisionTimeline(c.id, "ADMIN");
  const guidance = await complaintGuidance("ADMIN", me.id, c.id);
  const L = labels(locale);
  const rule = t(RECOMMENDATION_RULE, RECOMMENDATION_RULE_EN);
  const st = c.status as Status;
  const needsAssign = st === "UNDER_REVIEW" || REASSIGNABLE.includes(st);
  const rec = needsAssign ? await recommendResearchers(c.categoryId, locale) : null;
  const audits = await db.auditLog.findMany({ where: { entityType: "Complaint", entityId: String(c.id) }, include: { user: { select: { fullName: true, fullNameEn: true } } }, orderBy: { createdAt: "desc" }, take: 8 });
  const openReq = c.infoRequests.filter((r) => r.status === "OPEN").length;

  return (
    <>
      <PageHeader
        crumbs={[{ label: t("الشكاوى", "Complaints"), href: "/admin/complaints" }, { label: c.referenceNo }]}
        title={<ComplaintTitle c={c} visitorLabel={c.beneficiary.isVisitor ? t("مُضافة من زائر", "Visitor-submitted") : undefined} />}
        actions={<LinkButton href={`/print/complaints/${c.id}`} target="_blank" variant="secondary" size="sm" icon={<Printer className="size-4" aria-hidden />}>{t("ملخص للطباعة", "Printable summary")}</LinkButton>}
      />
      <Card className="mb-6">
        <CardBody>
          <Journey status={c.status} history={c.history} submittedAt={c.submittedAt} implementationDueDate={c.implementationDueDate} />
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Section title={t("بيانات الشكوى", "Complaint information")}>
            <ComplaintSummary c={c} showContact />
            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-ink-500">{t("مستندات الشكوى", "Complaint documents")}</p>
              <AttachmentList items={c.attachments.filter((a) => a.context === "COMPLAINT")} />
            </div>
          </Section>
          {c.infoRequests.length > 0 && (
            <Section title={t("طلبات الإفادة والردود", "Response requests and replies")} description={openReq ? t(`${openReq} طلب بانتظار الرد`, `${openReq} awaiting a response`) : undefined}>
              <div className="space-y-3">{c.infoRequests.map((r) => <RequestCard key={r.id} r={r} beneficiary={c.beneficiary} />)}</div>
            </Section>
          )}
          {(c.investigationReport || c.committeeReturns.length > 0) && (
            <Section title={t("نتائج الدراسة والتوصية", "Findings and recommendation")}><ReportView report={c.investigationReport} returns={c.committeeReturns} /></Section>
          )}
          {c.decision && <Section title={t("القرار", "Decision")}><DecisionCard d={c.decision} printHref={`/print/decisions/${c.id}`} /></Section>}
          {(c.implementationReports.length > 0 || ["PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED"].includes(st)) && (
            <Section title={t("تنفيذ القرار", "Implementation")}><ImplementationList reports={c.implementationReports} /></Section>
          )}
          <Section title={t("السجل الزمني", "Timeline")}><Timeline history={c.history} /></Section>
        </div>

        <aside className="space-y-6">
          <GuidanceCard g={guidance} locale={locale} />
          <Card>
            <CardHeader title={t("الإجراء التالي", "Next step")} />
            <CardBody className="space-y-3">
              {st === "SUBMITTED" && (
                <>
                  <p className="text-sm text-ink-600">{t("راجع اكتمال البيانات والمستندات ثم ابدأ الفرز.", "Check that the details and documents are complete, then start screening.")}</p>
                  <ActionForm action={startScreeningAction}>
                    <input type="hidden" name="complaintId" value={c.id} />
                    <SubmitButton className="w-full"><PlayCircle className="size-4" aria-hidden /> {t("بدء الفرز", "Start screening")}</SubmitButton>
                  </ActionForm>
                </>
              )}
              {st === "UNDER_REVIEW" && (
                <>
                  <AssignForm complaintId={c.id} candidates={rec!.list} recommendedId={rec!.recommendedId} rule={rule} />
                  <div className="border-t border-line pt-3">
                    <ConfirmAction
                      action={rejectComplaintAction}
                      hidden={{ complaintId: c.id }}
                      triggerLabel={t("رفض الشكوى", "Reject complaint")}
                      triggerIcon={<Ban className="size-4" aria-hidden />}
                      triggerVariant="ghost"
                      title={t("رفض الشكوى شكلاً", "Reject the complaint on form")}
                      description={t("يُبلغ المستفيد بالسبب فوراً، ولا يمكن التراجع عن الرفض.", "The beneficiary is told the reason immediately. A rejection cannot be undone.")}
                      confirmLabel={t("تأكيد الرفض", "Confirm rejection")}
                      confirmVariant="danger"
                      reason={{ label: t("سبب الرفض", "Reason for rejection"), required: true, hint: t("يظهر للمستفيد. 10 أحرف على الأقل.", "Shown to the beneficiary. At least 10 characters.") }}
                    />
                  </div>
                </>
              )}
              {REASSIGNABLE.includes(st) && (
                <>
                  <p className="text-sm text-ink-600">
                    {t("مسندة إلى", "Assigned to")} <span className="font-semibold text-ink-900">{c.researcher && personName(c.researcher, locale)}</span> ({refName(c.team, locale)}).
                  </p>
                  <details className="group rounded-md border border-line">
                    <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium text-brand-700">{t("إعادة إسناد الشكوى", "Reassign complaint")}</summary>
                    <div className="border-t border-line p-3">
                      <AssignForm complaintId={c.id} candidates={rec!.list} recommendedId={rec!.recommendedId} currentId={c.researcherId} rule={rule} reassign />
                    </div>
                  </details>
                </>
              )}
              {st === "COMMITTEE_REVIEW" && <p className="text-sm text-ink-600">{t("الشكوى معروضة على اللجنة بانتظار القرار.", "The complaint is with the committee awaiting a decision.")}</p>}
              {st === "DECISION_ISSUED" && c.decision && (outcomeNeedsAction(c.decision.outcome) ? (
                <>
                  <p className="text-sm text-ink-600">{t("القرار يتطلب إجراءً من مقدم الخدمة. حدّد مهلة التنفيذ وأحِله.", "The decision requires action from the provider. Set a deadline and send it for implementation.")}</p>
                  <SendForImplementationForm complaintId={c.id} defaultDays={DEFAULT_IMPLEMENTATION_DAYS} />
                </>
              ) : (
                <>
                  <p className="text-sm text-ink-600">{t("القرار برفض الشكوى موضوعاً ولا يتطلب تنفيذاً. أُبلغ المستفيد بالقرار ومسوّغاته.", "The complaint was dismissed on its merits, so nothing needs implementing. The beneficiary has been told the decision and its reasons.")}</p>
                  <ConfirmAction action={closeComplaintAction} hidden={{ complaintId: c.id }} triggerLabel={t("إغلاق الشكوى", "Close complaint")} triggerIcon={<Lock className="size-4" aria-hidden />} title={t("إغلاق الشكوى", "Close complaint")} description={t("تُغلق الشكوى نهائياً ويُبلغ المستفيد.", "The complaint is closed for good and the beneficiary is told.")} confirmLabel={t("تأكيد الإغلاق", "Confirm closing")} reason={{ label: t("ملاحظة الإغلاق (اختياري)", "Closing note (optional)") }} />
                </>
              ))}
              {st === "PENDING_IMPLEMENTATION" && <p className="text-sm text-ink-600">{t("بانتظار بلاغ التنفيذ من مقدم الخدمة.", "Waiting for the provider's implementation report.")}</p>}
              {st === "IMPLEMENTATION_REPORTED" && <p className="text-sm text-ink-600">{t("بلاغ التنفيذ بانتظار تحقق الباحث.", "The implementation report is waiting for the researcher to verify it.")}</p>}
              {st === "RESOLVED" && (
                <>
                  <p className="flex items-center gap-2 text-sm text-ink-700"><CheckCircle2 className="size-4 text-brand-600" aria-hidden />{t("تحقق الباحث من تنفيذ القرار.", "The researcher verified that the decision was implemented.")}</p>
                  <ConfirmAction action={closeComplaintAction} hidden={{ complaintId: c.id }} triggerLabel={t("إغلاق الشكوى", "Close complaint")} triggerIcon={<Lock className="size-4" aria-hidden />} title={t("إغلاق الشكوى", "Close complaint")} description={t("تُغلق الشكوى نهائياً ويُبلغ المستفيد.", "The complaint is closed for good and the beneficiary is told.")} confirmLabel={t("تأكيد الإغلاق", "Confirm closing")} reason={{ label: t("ملاحظة الإغلاق (اختياري)", "Closing note (optional)") }} />
                </>
              )}
              {st === "CLOSED" && <Alert tone="success">{t("أُغلقت الشكوى في", "Closed on")} {fmtDateTime(c.closedAt, locale)}.</Alert>}
              {st === "REJECTED" && <Alert tone="danger">{t("رُفضت الشكوى شكلاً، وأُبلغ المستفيد بالسبب.", "The complaint was rejected on form and the beneficiary was told why.")}</Alert>}
            </CardBody>
          </Card>
          {!["SUBMITTED", "REJECTED"].includes(st) && <DecisionSupportPanel complaintId={c.id} providerName={refName(c.provider, locale)} categoryName={refName(c.category, locale)} hrefBase="/admin/complaints" />}
          <AssignmentHistory items={c.assignments} />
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
          <Card>
            <CardHeader title={t("آخر عمليات التدقيق", "Recent audit events")} />
            <CardBody>
              <ul className="space-y-2 text-xs">
                {audits.map((a) => (
                  <li key={a.id} className="flex justify-between gap-2">
                    <span className="text-ink-700">{L.audit(a.action)} — {a.user ? personName(a.user, locale) : t("النظام", "System")}</span>
                    <span className="num shrink-0 text-ink-400">{fmtDateTime(a.createdAt, locale)}</span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
          <DecisionTimeline entries={timeline} locale={locale} />
        </aside>
      </div>
    </>
  );
}
