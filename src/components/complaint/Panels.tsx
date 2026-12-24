import Link from "next/link";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, personName } from "@/lib/i18n/labels";
import { AlertTriangle, ArrowLeftRight, BarChart3, Info } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { fmtDateTime, fmtNumber } from "@/lib/format";
import { decisionSupport } from "@/server/services/analytics";
import type { ComplaintDetail } from "@/server/services/complaints";

/**
 * Decision support (enhancement 5). Every figure is a plain count from the
 * database with its definition shown — rule-based, not AI.
 */
export async function DecisionSupportPanel({ complaintId, providerName, categoryName, hrefBase }: { complaintId: number; providerName: string; categoryName: string; hrefBase: string }) {
  const s = await decisionSupport(complaintId);
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const rows = [
    { label: t(`شكاوى أخرى ضد ${providerName} خلال 12 شهراً`, `Other complaints against ${providerName} in 12 months`), value: fmtNumber(s.providerTotal), hint: t(`متوسط مقدمي الخدمة: ${fmtNumber(s.avgPerProvider, 1)}`, `Average per provider: ${fmtNumber(s.avgPerProvider, 1)}`) },
    { label: t(`منها في تصنيف «${categoryName}»`, `Of these, in “${categoryName}”`), value: fmtNumber(s.providerSameCategory) },
    { label: t("نسبة القرارات لصالح المستفيدين ضد هذا المقدم", "Decisions in the beneficiary's favour against this provider"), value: s.providerUpheldRate === null ? "—" : `${fmtNumber(s.providerUpheldRate)}${t("٪", "%")}`, hint: t(`من ${fmtNumber(s.providerDecisions)} قرار`, `Out of ${fmtNumber(s.providerDecisions)} decisions`) },
    { label: t("شكاوى سابقة لنفس المستفيد", "Earlier complaints by the same beneficiary"), value: fmtNumber(s.beneficiaryPrev) },
  ];
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><BarChart3 className="size-4 text-brand-700" aria-hidden />{t("مؤشرات مساندة للقرار", "Decision support indicators")}</span>} description={t("أرقام محسوبة من سجلات المنصة، للاستئناس فقط.", "Counts from the platform's records, for reference only.")} />
      <CardBody className="space-y-4">
        {s.recurring && (
          <p className="flex gap-2 rounded-md bg-warning-50 px-3 py-2 text-xs leading-relaxed text-warning-700">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t("نمط متكرر: 3 شكاوى أو أكثر ضد مقدم الخدمة نفسه في التصنيف نفسه خلال 12 شهراً.", "Recurring pattern: 3 or more complaints against this provider in the same category within 12 months.")}
          </p>
        )}
        <dl className="divide-y divide-line text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
              <dt className="text-ink-600">
                {r.label}
                {r.hint && <span className="block text-2xs text-ink-400">{r.hint}</span>}
              </dt>
              <dd className="num font-semibold text-ink-900">{r.value}</dd>
            </div>
          ))}
        </dl>
        {s.similar.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-semibold text-ink-500">{t("قرارات سابقة مشابهة (نفس المقدم والتصنيف)", "Similar earlier decisions (same provider and category)")}</p>
            <ul className="space-y-1.5">
              {s.similar.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2 text-xs">
                  <Link href={`${hrefBase}/${x.id}`} className="ltr num link">{x.referenceNo}</Link>
                  <Badge tone={x.decision?.outcome === "DISMISSED" ? "neutral" : "success"} dot={false}>{L.outcome(x.decision!.outcome)}</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="flex gap-1.5 text-2xs leading-relaxed text-ink-400"><Info className="mt-px size-3 shrink-0" aria-hidden />{t("لا تُغني هذه المؤشرات عن دراسة وقائع الشكوى، ولا تُستخدم وحدها أساساً للقرار.", "These indicators do not replace studying the facts of the complaint and are never the sole basis for a decision.")}</p>
      </CardBody>
    </Card>
  );
}

export async function AssignmentHistory({ items }: { items: ComplaintDetail["assignments"] }) {
  if (!items.length) return null;
  const { locale } = await getPreferences();
  const t = translator(locale);
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><ArrowLeftRight className="size-4 text-brand-700" aria-hidden />{t("سجل الإسناد", "Assignment history")}</span>} />
      <CardBody>
        <ol className="space-y-3 text-sm">
          {[...items].reverse().map((a) => (
            <li key={a.id} className="border-s-2 border-line ps-3">
              <p className="font-medium text-ink-900">
                {a.previousResearcher ? <>{t("من", "From")} {personName(a.previousResearcher, locale)} {t("إلى", "to")} {personName(a.researcher, locale)}</> : <>{t("إلى", "To")} {personName(a.researcher, locale)}</>}
              </p>
              <p className="text-2xs text-ink-500">
                {refName(a.team, locale)} · {personName(a.assignedBy, locale)} · <span className="num">{fmtDateTime(a.createdAt, locale)}</span>
              </p>
              {a.reason && <p dir="auto" className="mt-1 text-xs text-ink-600">{a.reason}</p>}
              {a.followedRecommendation && <p className="mt-1 text-2xs text-ink-400">{t("وفق ترشيح النظام", "Followed the system's recommendation")}</p>}
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}

export function Section({ title, description, actions, children, id }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <Card>
      <div id={id} className="scroll-mt-20">
        <CardHeader title={title} description={description} actions={actions} />
        <CardBody>{children}</CardBody>
      </div>
    </Card>
  );
}
