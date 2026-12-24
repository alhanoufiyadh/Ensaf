import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { RotateCcw } from "lucide-react";
import { GuidanceCard } from "@/components/complaint/GuidanceCard";
import { complaintGuidance } from "@/server/services/guidance";
import { DecisionTimeline } from "@/components/complaint/DecisionTimeline";
import { decisionTimeline } from "@/server/services/decision-timeline";
import { requireRole } from "@/server/auth/guards";
import { getComplaintDetail } from "@/server/services/complaints";
import { returnToResearcherAction } from "@/server/actions/workflow";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { Journey } from "@/components/complaint/Journey";
import { AttachmentList, ComplaintSummary, ComplaintTitle, DecisionCard, ImplementationList, ReportView, RequestCard, Timeline } from "@/components/complaint/Blocks";
import { DecisionSupportPanel, Section } from "@/components/complaint/Panels";
import { DecisionForm, VoteForm } from "@/components/complaint/forms";
import { db } from "@/lib/db";
import { committeeBlocked } from "@/server/access";
import { committeeState } from "@/server/services/committee";
import { DeclarationGate, GovernancePanel } from "@/components/complaint/Governance";
import { fmtDateTime } from "@/lib/format";
import { labels, personName } from "@/lib/i18n/labels";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { refName } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("النظر في الشكوى", "Review complaint") };
}

export default async function CommitteeComplaint({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("COMMITTEE_MEMBER");
  const c = await getComplaintDetail(me, Number((await params).id));
  if (!c) notFound();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const reviewing = c.status === "COMMITTEE_REVIEW";
  const blocked = await committeeBlocked(me, c.id);
  if (blocked) return <DeclarationGate complaintId={c.id} referenceNo={c.referenceNo} providerName={refName(c.provider, locale)} categoryName={refName(c.category, locale)} recused={blocked === "RECUSED"} locale={locale} />;
  const gov = await committeeState(c.id);
  const timeline = await decisionTimeline(c.id, "COMMITTEE_MEMBER");
  const guidance = await complaintGuidance("COMMITTEE_MEMBER", me.id, c.id);
  const myStatus = gov.statusOf(me.id);
  const r = c.investigationReport;
  const L = labels(locale);
  // Only votes backed by a valid "no conflict" declaration are shown or counted; older records without one are ignored.
  const countedIds = gov.counted.map((v) => v.id);
  const votes = countedIds.length === 0 ? [] : await db.committeeVote.findMany({ where: { id: { in: countedIds } }, include: { member: { select: { id: true, fullName: true, fullNameEn: true } } }, orderBy: { updatedAt: "asc" } });
  const mine = votes.find((v) => v.memberId === me.id);
  const tally = (["UPHELD", "PARTIALLY_UPHELD", "DISMISSED"] as const).map((o) => ({ o, n: votes.filter((v) => v.outcome === o).length }));
  const answered = c.infoRequests.filter((x) => x.status === "ANSWERED");
  return (
    <>
      <PageHeader crumbs={[{ label: reviewing ? t("قائمة اللجنة", "Committee queue") : t("القرارات الصادرة", "Issued decisions"), href: reviewing ? "/committee" : "/committee/decisions" }, { label: c.referenceNo }]} title={<ComplaintTitle c={c} visitorLabel={c.beneficiary.isVisitor ? t("مُضافة من زائر", "Visitor-submitted") : undefined} />} />
      <Card className="mb-6"><CardBody><Journey status={c.status} history={c.history} submittedAt={c.submittedAt} implementationDueDate={c.implementationDueDate} /></CardBody></Card>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          <Section title={t("نتائج الدراسة وتوصية الباحث", "Findings and the researcher's recommendation")} description={c.researcher ? `${t("الباحث:", "Researcher:")} ${personName(c.researcher, locale)}` : undefined}><ReportView report={r} returns={c.committeeReturns} /></Section>
          <Section title={t("بيانات الشكوى", "Complaint information")}>
            <ComplaintSummary c={c} />
            <div className="mt-5"><p className="mb-2 text-xs font-medium text-ink-500">{t("مستندات الشكوى", "Complaint documents")}</p><AttachmentList items={c.attachments.filter((a) => a.context === "COMPLAINT")} /></div>
          </Section>
          <Section title={t("الإفادات", "Responses")} description={t(`${answered.length} إفادة واردة`, `${answered.length} received`)}>
            <div className="space-y-3">{c.infoRequests.length ? c.infoRequests.map((x) => <RequestCard key={x.id} r={x} beneficiary={c.beneficiary} />) : <p className="text-sm text-ink-500">{t("لم تُطلب إفادات في هذه الشكوى.", "No responses were requested for this complaint.")}</p>}</div>
          </Section>
          {c.decision && <Section title={t("القرار", "Decision")}><DecisionCard d={c.decision} printHref={`/print/decisions/${c.id}`} /></Section>}
          {c.implementationReports.length > 0 && <Section title={t("تنفيذ القرار", "Implementation")}><ImplementationList reports={c.implementationReports} /></Section>}
          <Section title={t("السجل الزمني", "Timeline")}><Timeline history={c.history} /></Section>
        </div>
        <aside className="space-y-6">
          <GuidanceCard g={guidance} locale={locale} />
          {reviewing && <GovernancePanel complaintId={c.id} gov={gov} meStatus={myStatus} reviewing={reviewing} locale={locale} />}
          {(reviewing || votes.length > 0) && (
            <Section id="votes" title={t("تصويت الأعضاء والتعليقات", "Member votes and comments")} description={t("الأصوات استرشادية لمن يصدر القرار، وتظهر لأعضاء اللجنة فقط.", "Votes guide whoever issues the decision and are visible to committee members only.")}>
              <ul className="mb-4 grid grid-cols-3 gap-2 text-center" aria-label={t("حصيلة الأصوات", "Vote tally")}>
                {tally.map(({ o, n }) => (
                  <li key={o} className="rounded-md border border-line px-2 py-2">
                    <span className="num block text-xl font-bold text-ink-900">{n}</span>
                    <span className="text-2xs text-ink-600">{L.outcome(o)}</span>
                  </li>
                ))}
              </ul>
              {votes.length > 0 && (
                <ul className="mb-4 space-y-3 text-sm">
                  {votes.map((v) => (
                    <li key={v.id}>
                      <p className="text-2xs text-ink-500">{personName(v.member, locale)}{v.memberId === me.id ? ` (${t("أنت", "you")})` : ""} · <span className="num">{fmtDateTime(v.updatedAt, locale)}</span></p>
                      <p className="font-medium text-ink-900">{L.outcome(v.outcome)}</p>
                      {v.comment && <p dir="auto" className="mt-0.5 leading-relaxed text-ink-700">{v.comment}</p>}
                    </li>
                  ))}
                </ul>
              )}
              {reviewing && <div className="border-t border-line pt-4"><VoteForm key={mine?.updatedAt.toISOString() ?? "new"} complaintId={c.id} mine={mine ? { outcome: mine.outcome, comment: mine.comment } : undefined} /></div>}
            </Section>
          )}
          {reviewing && (
            <Section title={t("إصدار القرار", "Issue decision")} description={t("القرار يُبنى على نتائج الدراسة والإفادات. اكتب المسوّغات بوضوح لأنها تظهر للأطراف.", "Base the decision on the findings and responses. Write the reasons clearly: both parties will see them.")}>
              {gov.state.state !== "ready" && <p data-testid="decision-blocked" role="status" className="mb-3 rounded-md bg-warning-50 px-3 py-2 text-sm text-warning-800">{t("لا يمكن إصدار القرار الآن: ", "The decision cannot be issued yet: ")}{t(gov.state.reason[0], gov.state.reason[1])}</p>}
              {gov.state.state === "ready" && <p className="mb-3 text-sm text-ink-700">{t("نتيجة الأغلبية: ", "Majority outcome: ")}<strong>{L.outcome(gov.state.majority)}</strong>. {t("يجب أن يطابقها القرار.", "The decision must match it.")}</p>}
              <DecisionForm complaintId={c.id} recommended={r ? { outcome: r.recommendedOutcome, action: r.recommendedAction } : undefined} />
              <div className="mt-4 border-t border-line pt-4">
                <p className="mb-2 text-xs text-ink-500">{t("إذا كانت الدراسة ناقصة، أعدها إلى الباحث مع بيان المطلوب.", "If the study is incomplete, return it to the researcher and say what is needed.")}</p>
                <ConfirmAction action={returnToResearcherAction} hidden={{ complaintId: c.id }} triggerLabel={t("إعادة للباحث", "Return to researcher")} triggerIcon={<RotateCcw className="size-4" aria-hidden />} triggerVariant="secondary"
                  title={t("إعادة الشكوى لاستكمال الدراسة", "Return the complaint for further study")} description={t("تعود الشكوى إلى الباحث ويُبلغ بالسبب.", "The complaint goes back to the researcher, who is told why.")} confirmLabel={t("إعادة", "Return")} reason={{ label: t("المطلوب استكماله", "What needs completing"), required: true, hint: t("10 أحرف على الأقل", "At least 10 characters") }} />
              </div>
            </Section>
          )}
          <DecisionSupportPanel complaintId={c.id} providerName={refName(c.provider, locale)} categoryName={refName(c.category, locale)} hrefBase="/committee/complaints" />
          <DecisionTimeline entries={timeline} locale={locale} />
        </aside>
      </div>
    </>
  );
}
