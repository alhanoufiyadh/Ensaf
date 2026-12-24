import { committeeBlocked } from "@/server/access";
import { notFound } from "next/navigation";
import { localize } from "@/lib/i18n/messages";
import type { Metadata } from "next";
import { getCurrentUser } from "@/server/auth/session";
import { getComplaintDetail } from "@/server/services/complaints";
import { getPreferences } from "@/lib/preferences-server";
import { translator, type Locale } from "@/lib/preferences";
import { descriptionOf, labels, personName, refName, subjectOf } from "@/lib/i18n/labels";
import { CopyNote, Letterhead, PrintFooter, Row } from "../../Letterhead";
import { fmtDate, fmtDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "ملخص الشكوى | Complaint summary" };

/** Printable complaint summary, staff only (beneficiaries see their own detail page). `?lang=ar|en` picks the labels. */
export default async function PrintComplaint({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const me = (await getCurrentUser())!;
  if (!["ADMIN", "RESEARCHER", "COMMITTEE_MEMBER"].includes(me.role)) notFound();
  const c = await getComplaintDetail(me, Number((await params).id));
  if (!c || (await committeeBlocked(me, c.id))) notFound();
  const q = (await searchParams).lang;
  const locale: Locale = q === "en" || q === "ar" ? q : (await getPreferences()).locale;
  const t = translator(locale), L = labels(locale), en = locale === "en";
  const translated = c.originalDescription && c.translationTarget;
  return (
    <div dir={en ? "ltr" : "rtl"} lang={locale}>
      <Letterhead title={t("ملخص شكوى", "Complaint summary")} refNo={c.referenceNo} locale={locale} />
      {en && <CopyNote>English copy: the labels are in English. Text written by people (complaint, responses, findings, decisions) is reproduced exactly as it was written, in its own language.</CopyNote>}
      <section>
        <h2 className="mb-2 text-sm font-bold text-brand-800">{t("بيانات الشكوى", "Complaint details")}</h2>
        <dl>
          <Row k={t("الموضوع", "Subject")} v={subjectOf(c, locale)} />
          <Row k={t("الحالة", "Status")} v={L.status(c.status)} />
          <Row k={t("المستفيد", "Beneficiary")} v={personName(c.beneficiary, locale)} />
          <Row k={t("مقدم الخدمة", "Service provider")} v={refName(c.provider, locale)} />
          <Row k={t("التصنيف", "Category")} v={refName(c.category, locale)} />
          <Row k={t("تاريخ الواقعة", "Incident date")} v={fmtDate(c.incidentDate, locale)} />
          <Row k={t("تاريخ التقديم", "Submitted")} v={fmtDateTime(c.submittedAt, locale)} />
          <Row k={t("الباحث", "Researcher")} v={c.researcher ? `${personName(c.researcher, locale)} — ${refName(c.team, locale)}` : "—"} />
        </dl>
        {translated ? (
          <>
            <CopyNote>{t(`النص أدناه ترجمة آلية اعتمدها المستفيد (إلى ${c.translationTarget === "ar" ? "العربية" : "الإنجليزية"}). النص الأصلي كما كتبه المستفيد مرفق بعده.`, `The text below is a machine translation approved by the beneficiary (into ${c.translationTarget === "ar" ? "Arabic" : "English"}). The original, as the beneficiary wrote it, follows.`)}</CopyNote>
            <h3 className="mt-3 text-xs font-bold text-ink-700">{t("الترجمة المعتمدة", "Approved translation")}</h3>
            <p dir="auto" className="mt-1 whitespace-pre-line text-sm leading-7">{c.description}</p>
            <h3 className="mt-4 text-xs font-bold text-ink-700">{t("النص الأصلي", "Original text")}</h3>
            <p dir="auto" className="mt-1 whitespace-pre-line text-sm leading-7">{c.originalDescription}</p>
          </>
        ) : <p dir="auto" className="mt-3 whitespace-pre-line text-sm leading-7">{descriptionOf(c, locale)}</p>}
      </section>
      {c.infoRequests.length > 0 && (
        <section className="mt-6 break-inside-avoid">
          <h2 className="mb-2 text-sm font-bold text-brand-800">{t("طلبات الإفادة", "Information requests")}</h2>
          {c.infoRequests.map((r) => (
            <div key={r.id} className="mb-3 border-s-2 border-line ps-3 text-sm">
              <p className="font-semibold">{refName(r.provider ?? r.department, locale)} — {L.requestStatus(r.status)} <span className="num text-2xs font-normal text-ink-500">({fmtDate(r.createdAt, locale)})</span></p>
              <p dir="auto" className="text-ink-700">{r.question}</p>
              {r.responseText && <p dir="auto" className="mt-1 text-ink-900"><span className="font-medium">{t("الرد: ", "Response: ")}</span>{r.responseText}</p>}
            </div>
          ))}
        </section>
      )}
      {c.investigationReport && (
        <section className="mt-6 break-inside-avoid">
          <h2 className="mb-2 text-sm font-bold text-brand-800">{t("نتائج الدراسة", "Study findings")}</h2>
          <p dir="auto" className="whitespace-pre-line text-sm leading-7">{c.investigationReport.findings}</p>
          <p className="mt-2 text-sm"><span className="font-semibold">{t("التوصية: ", "Recommendation: ")}</span>{L.outcome(c.investigationReport.recommendedOutcome)} — <span dir="auto">{c.investigationReport.recommendationText}</span></p>
        </section>
      )}
      {c.decision && (
        <section className="mt-6 break-inside-avoid">
          <h2 className="mb-2 text-sm font-bold text-brand-800">{t("القرار", "Decision")} {c.decision.decisionNo}</h2>
          <p className="text-sm"><span className="font-semibold">{L.outcome(c.decision.outcome)}: </span><span dir="auto">{c.decision.decisionText}</span></p>
        </section>
      )}
      <section className="mt-6">
        <h2 className="mb-2 text-sm font-bold text-brand-800">{t("السجل الزمني", "Timeline")}</h2>
        <table className="w-full text-xs">
          <tbody>
            {c.history.map((h) => (
              <tr key={h.id} className="border-b border-line align-top">
                <td className="num w-36 py-1.5 text-ink-500">{fmtDateTime(h.createdAt, locale)}</td>
                <td className="py-1.5 font-medium">{L.status(h.toStatus)}</td>
                <td className="py-1.5 text-ink-600">{personName(h.actor, locale)} ({L.role(h.actor.role)}){h.comment ? ` — ${localize(h.comment, locale)}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <PrintFooter locale={locale} />
    </div>
  );
}
