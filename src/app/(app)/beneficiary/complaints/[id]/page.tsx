import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/server/auth/guards";
import { getComplaintDetail } from "@/server/services/complaints";
import { PageHeader } from "@/components/ui/PageHeader";
import { db } from "@/lib/db";
import { SatisfactionForm } from "@/components/complaint/SatisfactionForm";
import { BeneficiaryProgress } from "@/components/complaint/BeneficiaryProgress";
import { getTranslator } from "@/lib/preferences-server";
import { AttachmentList, ComplaintSummary, DecisionCard, Timeline } from "@/components/complaint/Blocks";
import { Section } from "@/components/complaint/Panels";
import { AddFilesForm, RespondForm } from "@/components/complaint/forms";
import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { fmtDate } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { isFinal, type Status } from "@/server/workflow/transitions";
import { subjectOf } from "@/lib/i18n/labels";
import { InYourLanguage, TranslateRequest } from "@/components/complaint/InYourLanguage";
import { hasNativeName } from "@/lib/translate/languages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("تفاصيل الشكوى", "Complaint details") };
}

export default async function BeneficiaryComplaint({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("BENEFICIARY");
  const c = await getComplaintDetail(me, Number((await params).id));
  if (!c) notFound();
  const t = await getTranslator();
  const feedback = c.status === "CLOSED" ? await db.complaintSatisfaction.findUnique({ where: { complaintId: c.id }, select: { rating: true } }) : null;
  // Only requests addressed to the beneficiary; requests to the provider or departments stay internal.
  const requests = await db.infoRequest.findMany({
    where: { complaintId: c.id, targetType: "BENEFICIARY", status: { in: ["OPEN", "ANSWERED"] } },
    orderBy: { createdAt: "desc" },
    select: { id: true, question: true, dueDate: true, status: true, responseText: true, respondedAt: true },
  });
  const { locale } = await getPreferences();
  // Shown only when the complaint was written in a language other than Arabic or English; the official text on the page is never replaced.
  const showGuide = !!c.originalLanguage && c.originalLanguage !== "ar" && c.originalLanguage !== "en" && hasNativeName(c.originalLanguage);
  const rejection = c.status === "REJECTED" ? c.history.findLast((h) => h.toStatus === "REJECTED") : null;
  return (
    <>
      <PageHeader crumbs={[{ label: t("شكاواي", "My complaints"), href: "/beneficiary/complaints" }, { label: c.referenceNo }]} title={subjectOf(c, locale)} />
      <BeneficiaryProgress status={c.status as Status} history={c.history} submittedAt={c.submittedAt} deadline={c.implementationDueDate} />
      <div className="space-y-5">
          {showGuide && <InYourLanguage status={c.status as Status} complaintLang={c.originalLanguage!} />}
          {requests.map((r) => (
            <section key={r.id} id={`request-${r.id}`} aria-labelledby={`request-${r.id}-title`} className={r.status === "OPEN" ? "scroll-mt-20 rounded-lg border-2 border-warning-600/40 bg-warning-50 p-4 sm:p-5" : "rounded-lg border border-line bg-surface p-4 sm:p-5"}>
              <h2 id={`request-${r.id}-title`} className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink-900">
                {r.status === "OPEN" ? t("مطلوب منك: معلومات إضافية", "Action needed: more information") : t("المعلومات التي أرسلتها", "Information you sent")}
                {r.status === "OPEN" && <DeadlineBadge dueDate={r.dueDate} />}
              </h2>
              <p dir="auto" className="mt-2 text-sm leading-7 text-ink-800">{r.question}</p>
              {showGuide && <TranslateRequest requestId={r.id} complaintLang={c.originalLanguage!} />}
              {r.status === "OPEN" ? (
                <>
                  <p className="mt-1 text-xs text-ink-600">{t("أرسل ردك قبل", "Please reply by")} <span className="num">{fmtDate(r.dueDate, locale)}</span></p>
                  <div className="mt-4 rounded-md bg-surface p-4"><RespondForm requestId={r.id} /></div>
                </>
              ) : (
                <p dir="auto" className="mt-3 border-s-2 border-brand-600 ps-3 text-sm leading-7 text-ink-700">{r.responseText}</p>
              )}
            </section>
          ))}
          {rejection && (
            <Section title={t("سبب عدم قبول الشكوى", "Why the complaint was not accepted")}>
              <p dir="auto" className="text-sm leading-7 text-ink-800">{rejection.comment}</p>
              <p className="mt-2 text-xs text-ink-500">{t("يمكنك تقديم شكوى جديدة بعد استكمال المطلوب.", "You can submit a new complaint once the missing items are complete.")}</p>
            </Section>
          )}
          {c.decision && (
            <Section title={t("القرار", "Decision")} description={t("صدر عن لجنة النظر في الشكاوى", "Issued by the complaints committee")}>
              <DecisionCard d={c.decision} printHref={`/print/decisions/${c.id}`} />
            </Section>
          )}
          <Section title={t("بيانات الشكوى", "Complaint information")}><ComplaintSummary c={c} showBeneficiary={false} /></Section>
          <Section title={t("المستندات", "Documents")}>
            <AttachmentList items={c.attachments.filter((a) => a.context === "COMPLAINT")} empty={t("لم ترفق مستندات", "No documents attached")} />
            {!isFinal(c.status) && <div className="mt-5 border-t border-line pt-5"><AddFilesForm complaintId={c.id} /></div>}
          </Section>
        {c.status === "CLOSED" && <Section title={t("تقييم الخدمة", "Service feedback")}>
          {feedback ? <p role="status">{t("شكرًا لك، تم تسجيل تقييمك.", "Thank you. Your feedback was recorded.")}</p> : <SatisfactionForm complaintId={c.id} />}
        </Section>}
        <details className="rounded-lg border border-line bg-surface px-4 py-3 sm:px-5">
          <summary className="cursor-pointer py-1 text-sm font-semibold">{t("تفاصيل رحلة الشكوى", "Complaint journey details")}</summary>
          <div className="mt-4"><Timeline history={c.history} publicOnly /></div>
        </details>
      </div>
    </>
  );
}
