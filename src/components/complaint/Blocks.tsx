import { ComplaintTextToggle } from "@/components/complaint/ComplaintTextToggle";
import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import Link from "next/link";
import { CheckCircle2, Clock3, Download, FileImage, FileText, MessageSquareReply, RotateCcw, Send, XCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge, StatusBadge, VisitorBadge } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState } from "@/components/ui/States";
import { DescriptionList } from "@/components/ui/Card";
import { fmtBytes, fmtDate, fmtDateTime, dueText } from "@/lib/format";
import type { ComplaintDetail } from "@/server/services/complaints";
import { getPreferences } from "@/lib/preferences-server";
import { translator, type Locale } from "@/lib/preferences";
import { labels, refName, subjectOf, personName, descriptionOf, jobTitleOf } from "@/lib/i18n/labels";
import { localize } from "@/lib/i18n/messages";

async function i18n() {
  const { locale } = await getPreferences();
  return { locale, t: translator(locale), L: labels(locale) };
}

type Att = { id: number; originalName: string; sizeBytes: number; mimeType: string; createdAt: Date; uploadedBy?: { fullName: string; fullNameEn: string | null; role: string } | null };

export async function AttachmentList({ items, empty, compact }: { items: Att[]; empty?: string; compact?: boolean }) {
  const { locale, t } = await i18n();
  if (!items.length) return <p className="py-2 text-sm text-ink-500">{empty ?? t("لا توجد مرفقات", "No attachments")}</p>;
  return (
    <ul className={cn("divide-y divide-line rounded-md border border-line", compact && "text-xs")}>
      {items.map((a) => {
        const Icon = a.mimeType.startsWith("image/") ? FileImage : FileText;
        return (
          <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
            <Icon className="size-4 shrink-0 text-ink-500" strokeWidth={1.7} aria-hidden />
            <div className="min-w-0 flex-1">
              <p dir="auto" className="truncate text-sm font-medium text-ink-800">{a.originalName}</p>
              <p className="text-2xs text-ink-500">
                <span className="num">{fmtBytes(a.sizeBytes, locale)}</span> · {fmtDateTime(a.createdAt, locale)}
                {a.uploadedBy && <> · {personName(a.uploadedBy, locale)}</>}
              </p>
            </div>
            <a href={`/api/files/${a.id}`} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50" aria-label={t(`تنزيل ${a.originalName}`, `Download ${a.originalName}`)}>
              <Download className="size-3.5" aria-hidden /> {t("تنزيل", "Download")}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Status timeline. With publicOnly, internal steps and non-public comments are hidden (BR-PRV-02). */
export async function Timeline({ history, publicOnly }: { history: ComplaintDetail["history"]; publicOnly?: boolean }) {
  const { locale, t, L } = await i18n();
  const items = publicOnly ? history.filter((h) => h.isPublic) : history;
  if (!items.length) return <EmptyState compact title={t("لا توجد أحداث بعد", "No events yet")} />;
  return (
    <ol className="relative">
      {[...items].reverse().map((h, i, arr) => {
        const same = h.fromStatus === h.toStatus;
        return (
          <li key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < arr.length - 1 && <span aria-hidden className="absolute start-[9px] top-6 bottom-0 w-px bg-line-strong" />}
            <span aria-hidden className={cn("relative mt-1 size-[19px] shrink-0 rounded-full border-[5px] border-surface ring-1", i === 0 ? "bg-brand-700 ring-brand-700" : "bg-ink-300 ring-line-strong")} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="text-sm font-semibold text-ink-900">{publicOnly ? L.publicStatus(h.toStatus) : same ? t("إعادة إسناد", "Reassigned") : L.status(h.toStatus)}</p>
                {!publicOnly && !h.isPublic && <Badge tone="neutral" dot={false} className="text-2xs">{t("داخلي", "Internal")}</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-ink-500">
                <span className="num">{fmtDateTime(h.createdAt, locale)}</span>
                {!publicOnly && <> · {personName(h.actor, locale)} ({L.role(h.actor.role)})</>}
              </p>
              {h.comment && (publicOnly ? h.isPublic : true) && <p dir="auto" className="mt-1.5 rounded-md bg-subtle px-3 py-2 text-sm leading-relaxed text-ink-700">{localize(h.comment, locale)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Summary of the complaint record. Contact/identity details only when allowed (BR-PRV-01). */
export async function ComplaintSummary({ c, showContact, showBeneficiary = true }: { c: ComplaintDetail; showContact?: boolean; showBeneficiary?: boolean }) {
  const { locale, t, L } = await i18n();
  return (
    <div className="space-y-5">
      <DescriptionList
        cols={3}
        items={[
          { label: t("مقدم الخدمة", "Service provider"), value: refName(c.provider, locale) },
          { label: t("التصنيف", "Category"), value: refName(c.category, locale) },
          { label: t("تاريخ الواقعة", "Incident date"), value: <span className="num">{fmtDate(c.incidentDate, locale)}</span> },
          { label: t("تاريخ التقديم", "Submitted"), value: <span className="num">{fmtDateTime(c.submittedAt, locale)}</span> },
          { label: t("الرقم المرجعي لدى مقدم الخدمة", "Provider reference number"), value: c.providerReference ? <span className="ltr num">{c.providerReference}</span> : "—" },
          ...(showBeneficiary ? [{ label: t("المستفيد", "Beneficiary"), value: personName(c.beneficiary, locale) }] : []),
          ...(showContact
            ? [
                { label: t("الهوية", "Identity"), value: c.beneficiary.identityType ? `${L.identity(c.beneficiary.identityType)} — ${c.beneficiary.identityNumber}` : "—" },
                { label: t("الجوال", "Mobile"), value: <span className="ltr num">{c.beneficiary.mobile}</span> },
                { label: t("البريد الإلكتروني", "Email"), value: <span className="ltr">{c.beneficiary.email}</span> },
              ]
            : []),
        ]}
      />
      <div>
        <p className="text-xs font-medium text-ink-500">{t("تفاصيل الشكوى", "Complaint details")}</p>
        {c.originalDescription && (c.translationTarget === "ar" || c.translationTarget === "en")
          ? <ComplaintTextToggle original={{ subject: c.originalSubject, description: c.originalDescription }} translated={{ subject: c.originalSubject ? c.subject : "", description: c.description }}
              originalLanguage={c.originalLanguage ? langName(c.originalLanguage, locale) : "—"} target={c.translationTarget} translatedAt={c.translatedAt ? fmtDate(c.translatedAt, locale) : null} />
          : <p dir="auto" className="mt-1.5 whitespace-pre-line text-sm leading-7 text-ink-900">{descriptionOf(c, locale)}</p>}
      </div>
    </div>
  );
}

const langName = (code: string, locale: Locale) => { try { return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code; } catch { return code; } };

type Req = ComplaintDetail["infoRequests"][number];

export async function RequestCard({ r, children, beneficiary }: { r: Req; children?: React.ReactNode; beneficiary?: { fullName: string; fullNameEn: string | null } | null }) {
  const { locale, t, L } = await i18n();
  // A request addressed to the beneficiary has no provider or department: name the beneficiary (or at least the role) instead of a dash.
  const target = r.targetType === "BENEFICIARY" ? (beneficiary ? personName(beneficiary, locale) : t("المستفيد", "The beneficiary")) : refName(r.targetType === "PROVIDER" ? r.provider : r.department, locale);
  const due = r.status === "OPEN" ? dueText(r.dueDate, new Date(), locale) : null;
  const tone = r.status === "ANSWERED" ? "success" : r.status === "CANCELLED" ? "neutral" : due?.overdue ? "danger" : "warning";
  return (
    <article className="rounded-md border border-line">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle px-4 py-2.5">
        <div className="flex items-center gap-2 text-sm">
          <Send className="size-4 text-ink-500" strokeWidth={1.7} aria-hidden />
          <span className="font-semibold text-ink-900">{t("إلى:", "To:")} {target}</span>
          <span className="text-xs text-ink-500">({L.target(r.targetType)})</span>
        </div>
        <div className="flex items-center gap-2">
          {due && <DeadlineBadge dueDate={r.dueDate} />}
          <Badge tone={tone}>{due?.overdue ? t("متأخر", "Overdue") : L.requestStatus(r.status)}</Badge>
        </div>
      </header>
      <div className="space-y-3 px-4 py-3">
        <div>
          <p className="text-2xs text-ink-500">
            {personName(r.requestedBy, locale)} · <span className="num">{fmtDateTime(r.createdAt, locale)}</span> · {t("الموعد:", "Due:")} <span className="num">{fmtDate(r.dueDate, locale)}</span>
          </p>
          <p dir="auto" className="mt-1 text-sm leading-7 text-ink-800">{r.question}</p>
          {r.attachments.filter((a) => a.context === "REQUEST").length > 0 && (
            <div className="mt-2">
              <AttachmentList compact items={r.attachments.filter((a) => a.context === "REQUEST")} />
            </div>
          )}
        </div>
        {r.status === "ANSWERED" && (
          <div className="rounded-md border-s-2 border-brand-600 bg-brand-50/50 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-2xs text-ink-500">
              <MessageSquareReply className="size-3.5" aria-hidden /> {t("الرد من", "Response from")} {r.respondedBy && personName(r.respondedBy, locale)}
              {r.respondedBy?.jobTitle ? ` — ${jobTitleOf(r.respondedBy, locale)}` : ""} · <span className="num">{fmtDateTime(r.respondedAt, locale)}</span>
            </p>
            <p dir="auto" className="mt-1 text-sm leading-7 text-ink-900">{r.responseText}</p>
            {r.attachments.filter((a) => a.context === "RESPONSE").length > 0 && (
              <div className="mt-2">
                <AttachmentList compact items={r.attachments.filter((a) => a.context === "RESPONSE")} />
              </div>
            )}
          </div>
        )}
        {r.status === "CANCELLED" && <p className="text-xs text-ink-500">{t("سبب الإلغاء:", "Reason for cancellation:")} {r.cancelReason}</p>}
        {children}
      </div>
    </article>
  );
}

export async function ReportView({ report, returns }: { report: ComplaintDetail["investigationReport"]; returns: ComplaintDetail["committeeReturns"] }) {
  const { locale, t, L } = await i18n();
  return (
    <div className="space-y-4">
      {returns.map((r) => (
        <div key={r.id} className="flex gap-3 rounded-md border border-warning-600/25 bg-warning-50 px-4 py-3 text-sm">
          <RotateCcw className="mt-0.5 size-4 shrink-0 text-warning-600" aria-hidden />
          <div>
            <p className="font-semibold text-warning-700">{t("أعادتها اللجنة لاستكمال الدراسة", "Returned by the committee for further study")}</p>
            <p className="mt-0.5 text-2xs text-ink-500">{personName(r.member, locale)} · <span className="num">{fmtDateTime(r.createdAt, locale)}</span></p>
            <p dir="auto" className="mt-1 leading-relaxed text-ink-800">{r.reason}</p>
          </div>
        </div>
      ))}
      {!report ? (
        <EmptyState compact title={t("لم تُكتب نتائج الدراسة بعد", "No findings written yet")} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <span>{t("إعداد:", "Prepared by:")} {personName(report.researcher, locale)}</span>·<span className="num">{t("آخر تحديث", "Last updated")} {fmtDateTime(report.updatedAt, locale)}</span>
            {report.submittedAt ? <Badge tone="success">{t("مرفوعة إلى اللجنة", "Sent to the committee")}</Badge> : <Badge tone="neutral">{t("مسودة", "Draft")}</Badge>}
          </div>
          {report.facts && (
            <section>
              <h4 className="text-xs font-semibold text-ink-500">{t("وقائع الحالة", "Case facts")}</h4>
              <p dir="auto" className="mt-1 whitespace-pre-line text-sm leading-7 text-ink-900">{report.facts}</p>
            </section>
          )}
          <section>
            <h4 className="text-xs font-semibold text-ink-500">{t("التحليل ونتائج الدراسة", "Analysis and findings")}</h4>
            <p dir="auto" className="mt-1 whitespace-pre-line text-sm leading-7 text-ink-900">{report.findings}</p>
          </section>
          <section className="rounded-md border border-line bg-subtle px-4 py-3">
            <h4 className="text-xs font-semibold text-ink-500">{t("التوصية", "Recommendation")}</h4>
            <p className="mt-1 font-semibold text-ink-900">{L.outcome(report.recommendedOutcome)}</p>
            <p dir="auto" className="mt-1 text-sm leading-7 text-ink-800">{report.recommendationText}</p>
            {report.recommendedAction && <p className="mt-2 text-sm text-ink-700"><span className="font-medium">{t("الإجراء المقترح: ", "Proposed action: ")}</span>{report.recommendedAction}</p>}
          </section>
        </div>
      )}
    </div>
  );
}

export async function DecisionCard({ d, printHref }: { d: NonNullable<ComplaintDetail["decision"]>; printHref?: string }) {
  const { locale, t, L } = await i18n();
  const tone = d.outcome === "DISMISSED" ? "neutral" : "success";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone}>{L.outcome(d.outcome)}</Badge>
          <span className="ltr num text-xs text-ink-500">{d.decisionNo}</span>
          <span className="num text-xs text-ink-500">{fmtDate(d.issuedAt, locale)}</span>
        </div>
        {printHref && <Link href={printHref} className="link text-xs" target="_blank">{t("نسخة قابلة للطباعة", "Printable copy")}</Link>}
      </div>
      <section>
        <h4 className="text-xs font-semibold text-ink-500">{t("نص القرار", "Decision")}</h4>
        <p dir="auto" className="mt-1 text-sm leading-7 text-ink-900">{d.decisionText}</p>
      </section>
      <section>
        <h4 className="text-xs font-semibold text-ink-500">{t("المسوّغات", "Reasons")}</h4>
        <p dir="auto" className="mt-1 text-sm leading-7 text-ink-800">{d.justification}</p>
      </section>
      {d.correctiveAction && (
        <section className="rounded-md border-s-2 border-brand-700 bg-brand-50/60 px-4 py-3">
          <h4 className="text-xs font-semibold text-brand-800">{t("الإجراء المطلوب من مقدم الخدمة", "Action required from the provider")}</h4>
          <p dir="auto" className="mt-1 text-sm leading-7 text-ink-900">{d.correctiveAction}</p>
        </section>
      )}
      <p className="text-xs text-ink-500">{t("صدر عن لجنة النظر في الشكاوى — سجّله:", "Issued by the complaints committee. Recorded by")} {personName(d.issuedBy, locale)}</p>
    </div>
  );
}

export async function ImplementationList({ reports, children }: { reports: ComplaintDetail["implementationReports"]; children?: (r: ComplaintDetail["implementationReports"][number]) => React.ReactNode }) {
  const { locale, t, L } = await i18n();
  if (!reports.length) return <EmptyState compact title={t("لم يُقدَّم بلاغ تنفيذ بعد", "No implementation report yet")} icon={<Clock3 className="size-5" strokeWidth={1.6} aria-hidden />} />;
  return (
    <ol className="space-y-3">
      {reports.map((r, i) => {
        const Icon = r.status === "VERIFIED" ? CheckCircle2 : r.status === "REJECTED" ? XCircle : Clock3;
        return (
          <li key={r.id} className="rounded-md border border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle px-4 py-2.5">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Icon className={cn("size-4", r.status === "VERIFIED" ? "text-brand-600" : r.status === "REJECTED" ? "text-danger-600" : "text-warning-600")} />
                {t("بلاغ التنفيذ", "Implementation report")} <span className="num">{i + 1}</span>
              </p>
              <Badge tone={r.status === "VERIFIED" ? "success" : r.status === "REJECTED" ? "danger" : "warning"}>{L.implStatus(r.status)}</Badge>
            </div>
            <div className="space-y-3 px-4 py-3">
              <p className="text-2xs text-ink-500">{personName(r.submittedBy, locale)} · <span className="num">{fmtDateTime(r.createdAt, locale)}</span></p>
              <p dir="auto" className="text-sm leading-7 text-ink-900">{r.description}</p>
              <AttachmentList compact items={r.attachments} empty={t("لا توجد أدلة مرفقة", "No evidence attached")} />
              {r.reviewNote && (
                <p className={cn("rounded-md px-3 py-2 text-sm", r.status === "REJECTED" ? "bg-danger-50 text-danger-700" : "bg-brand-50 text-brand-800")}>
                  <span className="font-semibold">{r.status === "REJECTED" ? t("سبب الرفض: ", "Reason for rejection: ") : t("نتيجة التحقق: ", "Verification result: ")}</span>
                  <span dir="auto">{r.reviewNote}</span> {r.reviewedBy && <span className="text-2xs text-ink-500">— {personName(r.reviewedBy, locale)}{t("، ", ", ")}<span className="num">{fmtDateTime(r.reviewedAt, locale)}</span></span>}
                </p>
              )}
              {children?.(r)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export async function ComplaintTitle({ c, publicView, visitorLabel }: { c: { referenceNo: string; subject: string; subjectEn: string | null; status: string }; publicView?: boolean; visitorLabel?: string }) {
  const { locale } = await getPreferences();
  return (
    <span className="flex flex-col gap-1.5">
      <span className="flex flex-wrap items-center gap-2 text-sm font-normal">
        <span className="inline-flex items-center gap-0.5">
          <span className="ltr num rounded bg-ink-900/[0.05] px-2 py-0.5 text-xs font-semibold text-ink-700">{c.referenceNo}</span>
          <CopyButton value={c.referenceNo} />
        </span>
        <StatusBadge status={c.status} publicView={publicView} />
        {visitorLabel && <VisitorBadge label={visitorLabel} />}
      </span>
      <span dir="auto">{subjectOf(c, locale)}</span>
    </span>
  );
}
