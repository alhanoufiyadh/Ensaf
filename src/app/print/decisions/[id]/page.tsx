import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/server/auth/session";
import { getComplaintDetail } from "@/server/services/complaints";
import { getPreferences } from "@/lib/preferences-server";
import { translator, type Locale } from "@/lib/preferences";
import { labels, personName, refName, subjectOf } from "@/lib/i18n/labels";
import { CopyNote, Letterhead, PrintFooter, Row } from "../../Letterhead";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "قرار اللجنة | Committee decision" };

/** Printable committee decision for every party that can see the complaint (FR-FUP-01). `?lang=ar|en` picks the labels; the decision text stays as issued. */
export default async function PrintDecision({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const me = (await getCurrentUser())!;
  const c = await getComplaintDetail(me, Number((await params).id));
  if (!c?.decision) notFound();
  const q = (await searchParams).lang;
  const locale: Locale = q === "en" || q === "ar" ? q : (await getPreferences()).locale;
  const t = translator(locale), L = labels(locale), d = c.decision, en = locale === "en";
  return (
    <div dir={en ? "ltr" : "rtl"} lang={locale}>
      <Letterhead title={t("قرار لجنة النظر في الشكاوى", "Complaints Review Committee decision")} refNo={d.decisionNo} locale={locale} />
      {en && <CopyNote>English copy: the labels are in English. The decision text, reasons and required action below are reproduced exactly as issued by the committee, in the language they were written. This copy is not a separate decision.</CopyNote>}
      <dl>
        <Row k={t("رقم القرار", "Decision number")} v={<span className="ltr num">{d.decisionNo}</span>} />
        <Row k={t("تاريخ القرار", "Decision date")} v={fmtDate(d.issuedAt, locale)} />
        <Row k={t("رقم الشكوى", "Complaint number")} v={<span className="ltr num">{c.referenceNo}</span>} />
        <Row k={t("المستفيد", "Beneficiary")} v={personName(c.beneficiary, locale)} />
        <Row k={t("مقدم الخدمة", "Service provider")} v={refName(c.provider, locale)} />
        <Row k={t("موضوع الشكوى", "Complaint subject")} v={subjectOf(c, locale)} />
        <Row k={t("نتيجة القرار", "Decision outcome")} v={<span className="font-bold">{L.outcome(d.outcome)}</span>} />
      </dl>
      <section className="mt-6"><h2 className="mb-1 text-sm font-bold text-brand-800">{t("نص القرار", "Decision text")}{en ? " (as issued)" : ""}</h2><p dir="auto" className="text-sm leading-7">{d.decisionText}</p></section>
      <section className="mt-5"><h2 className="mb-1 text-sm font-bold text-brand-800">{t("المسوّغات", "Reasons")}{en ? " (as issued)" : ""}</h2><p dir="auto" className="text-sm leading-7">{d.justification}</p></section>
      {d.correctiveAction && (
        <section className="mt-5 rounded border border-brand-200 bg-brand-50/50 p-3 print:bg-white">
          <h2 className="mb-1 text-sm font-bold text-brand-800">{t("الإجراء المطلوب من مقدم الخدمة", "Action required from the service provider")}{en ? " (as issued)" : ""}</h2>
          <p dir="auto" className="text-sm leading-7">{d.correctiveAction}</p>
          {c.implementationDueDate && <p className="mt-1 text-sm">{t("مهلة التنفيذ:", "Implementation deadline:")} <span className="num font-semibold">{fmtDate(c.implementationDueDate, locale)}</span></p>}
        </section>
      )}
      <div className="mt-10 grid grid-cols-2 gap-8 text-sm">
        <div><p className="text-ink-500">{t("سجّل القرار", "Recorded by")}</p><p className="mt-1 font-semibold">{personName(d.issuedBy, locale)}</p><p className="text-xs text-ink-500">{d.issuedBy.jobTitle}</p></div>
        <div><p className="text-ink-500">{t("الختم", "Stamp")}</p><div className="mt-1 h-16 rounded border border-dashed border-line-strong" /></div>
      </div>
      <PrintFooter locale={locale} />
    </div>
  );
}
