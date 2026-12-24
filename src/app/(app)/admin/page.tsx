import { getPreferences, getTranslator } from "@/lib/preferences-server";
import { labels, subjectOf } from "@/lib/i18n/labels";
import { localize } from "@/lib/i18n/messages";
import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, CheckCircle2, Clock3, FileStack, Gavel, Inbox, Scale, Timer } from "lucide-react";
import { requireRole } from "@/server/auth/guards";
import { earlyWarnings } from "@/server/services/early-warning";
import { attentionList, executiveInsights, getAdminDashboard, monthlyTrend, type Period } from "@/server/services/analytics";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { ExecutiveInsights } from "@/components/charts/ExecutiveInsights";
import { BarList } from "@/components/charts/BarList";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { fmtDate, fmtNumber, sinceKind } from "@/lib/format";
import { sp1, type SP } from "@/lib/url";
import { cn } from "@/lib/cn";
import { PERIODS, PeriodSwitch, periodFrom } from "@/components/ui/PeriodSwitch";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslator();
  return { title: translate("لوحة المتابعة", "Dashboard") };
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const translate = await getTranslator();
  const { locale } = await getPreferences();
  const L = labels(locale);
  const en = locale === "en";
  await requireRole("ADMIN");
  const sp = await searchParams;
  const period = PERIODS.some((p) => p.key === sp1(sp, "period")) ? sp1(sp, "period")! : "all";
  const topAlerts = (await earlyWarnings()).slice(0, 3);
  const [d, trend, attention, insights] = await Promise.all([getAdminDashboard(periodFrom(period)), monthlyTrend(6, locale), attentionList(6, { skipOverdue: true }), executiveInsights(periodFrom(period))]);
  // Every drill-down carries the selected period so the destination count matches the metric.
  const pq = period === "all" ? "" : `&period=${period}`;
  const list = (q: string) => `/admin/complaints?${q}${pq}`;
  const metric = (m: string) => `/admin/metrics?m=${m}${pq}`;
  const pct = (v: number | null) => (v === null ? "—" : `${fmtNumber(v)}${translate("٪", "%")}`);
  return (
    <>
      <PageHeader
        title={translate("لوحة المتابعة", "Dashboard")}
        description={translate("مؤشرات محسوبة مباشرة من قاعدة البيانات للشكاوى المقدمة خلال الفترة المحددة. تعريف كل مؤشر أسفل الصفحة.", "Live metrics for complaints submitted during the selected period. Metric definitions are below.")}
        actions={<PeriodSwitch active={period} path="/admin" />}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={translate("إجمالي الشكاوى", "Total complaints")} value={fmtNumber(d.total)} hint={`${fmtNumber(d.open)} ${translate("مفتوحة", "open")} · ${fmtNumber(d.closed)} ${translate("مغلقة", "closed")} · ${fmtNumber(d.rejected)} ${translate("مرفوضة", "rejected")}`} icon={<FileStack className="size-5" />} href={list("tab=all")} />
        <StatCard label={translate("بانتظار الفرز", "Awaiting screening")} value={fmtNumber(d.awaitingScreening)} hint={translate("مقدمة أو قيد الفرز", "Submitted or under screening")} icon={<Inbox className="size-5" />} href={list("tab=screening")} />
        <StatCard label={translate("متوسط مدة المعالجة", "Average resolution time")} value={d.avgResolutionDays === null ? "—" : `${fmtNumber(d.avgResolutionDays, 1)} ${translate("يوم", "days")}`} hint={translate("من التقديم إلى الإغلاق", "From submission to closure")} icon={<Timer className="size-5" />} href={d.avgResolutionDays === null ? undefined : metric("resolution")} />
        <StatCard label={translate("نسبة الإغلاق", "Closure rate")} value={pct(d.resolutionRate)} hint={translate(`${fmtNumber(d.closed)} مغلقة من ${fmtNumber(d.total - d.rejected)} مقبولة شكلاً`, `${fmtNumber(d.closed)} closed of ${fmtNumber(d.total - d.rejected)} eligible`)} icon={<CheckCircle2 className="size-5" />} href={d.resolutionRate === null ? undefined : metric("closure")} />
        <StatCard label={translate("لدى اللجنة", "With the committee")} value={fmtNumber(d.atCommittee)} icon={<Scale className="size-5" />} href={list("tab=committee")} />
        <StatCard label={translate("قرارات لصالح المستفيد", "Decisions in favor of the beneficiary")} value={pct(d.upheldRate)} hint={`${translate("من", "Out of")} ${fmtNumber(d.decisions)} ${translate("قرار", "decisions")}`} icon={<Gavel className="size-5" />} href={d.decisions ? metric("upheld") : undefined} />
        <StatCard label={translate("طلبات إفادة متأخرة (عدد الطلبات)", "Overdue response requests (count of requests)")} value={fmtNumber(d.overdueRequests)} hint={translate(`موزعة على ${fmtNumber(d.overdueRequestComplaints)} شكوى · حاليًا، لكل الفترات`, `Spread over ${fmtNumber(d.overdueRequestComplaints)} complaints · now, all periods`)} icon={<Clock3 className="size-5" />} emphasis={d.overdueRequests ? "danger" : undefined} href={d.overdueRequests ? "/admin/metrics?m=overdue-requests" : undefined} />
        <StatCard label={translate("تنفيذ متأخر (عدد الشكاوى)", "Overdue implementation (count of complaints)")} value={fmtNumber(d.overdueImpl)} hint={translate("حاليًا، لكل الفترات", "Now, across all periods")} icon={<AlertTriangle className="size-5" />} emphasis={d.overdueImpl ? "danger" : undefined} href={d.overdueImpl ? "/admin/complaints?tab=all&overdue=impl" : undefined} />
      </div>

      <section aria-label={translate("إجراءات عاجلة", "Urgent actions")} className="mt-6 grid items-start gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title={translate("الإنذار المبكر", "Early warning")} description={translate("أبرز التنبيهات المحسوبة الآن من السجلات.", "Top alerts computed right now from the records.")} actions={<Link href="/admin/early-warning" className="text-sm font-medium text-brand-700 underline">{translate("عرض الكل", "View all")}</Link>} />
        {topAlerts.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-600">{translate("لا توجد تنبيهات حالياً.", "No alerts right now.")}</p> : (
          <ul className="divide-y divide-line">{topAlerts.map((a) => (
            <li key={a.id}><Link href={a.href} className="block px-5 py-2 hover:bg-subtle focus-visible:outline-2"><span className="text-sm font-medium text-ink-900">{translate(...a.title)}</span><span className="block truncate text-xs text-ink-600" title={translate(...a.why)}>{translate(...a.why)}</span></Link></li>
          ))}</ul>
        )}
      </Card>
      <Card id="act-first">
        <CardHeader title={translate("ابدأ بهذه", "Act on these first")} description={translate("غير المسندة أولاً ثم الأقرب موعداً ثم القرارات المعلّقة. المتأخرات في الإنذار المبكر.", "Unassigned first, then nearest deadlines, then decisions waiting. Overdue items are in early warning.")} />
        {attention.items.length === 0 ? (
          <EmptyState compact title={translate("لا شيء يحتاج إجراءً الآن", "Nothing needs action right now")} />
        ) : (
          <ul className="divide-y divide-line">
            {attention.items.map((i) => (
              <li key={i.id}>
                <Link href={`/admin/complaints/${i.id}`} className="flex items-start gap-3 px-5 py-2 hover:bg-subtle">
                  <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", i.severity === "danger" ? "bg-danger-600" : i.severity === "warning" ? "bg-warning-600" : "bg-info-600")} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="ltr num font-semibold text-brand-700">{i.referenceNo}</span>
                      <StatusBadge status={i.status} />
                    </p>
                    <p dir="auto" className="mt-0.5 truncate text-sm text-ink-800">{subjectOf(i, locale)}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{localize(i.reason, locale)} · {sinceKind(i.since) === "due" ? translate("الموعد", "Due") : translate("منذ", "Since")} <span className="num">{fmtDate(i.since, locale)}</span></p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </section>


      <ExecutiveInsights period={period} totals={d} insights={insights} />

      <div className="mt-6 grid gap-6">
        <Card>
          <CardHeader title={translate("الشكاوى حسب الحالة", "Complaints by status")} />
          <CardBody>
            <BarList data={d.byStatus.filter((s) => s.value > 0).map((s) => ({ label: L.status(s.status), value: s.value, href: list(`tab=all&status=${s.status}`) }))} />
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={translate("الشكاوى الواردة شهرياً", "Monthly complaints received")} description={translate("آخر 6 أشهر حسب تاريخ التقديم", "Last 6 months by submission date")} />
          <CardBody><ColumnChart data={trend.map((m) => ({ ...m, href: `/admin/complaints?tab=all&month=${m.month}` }))} caption={translate("عدد الشكاوى الواردة شهرياً", "Monthly complaint count")} /></CardBody>
        </Card>
        <Card>
          <CardHeader title={translate("حسب مقدم الخدمة", "By service provider")} />
          <CardBody><BarList data={d.byProvider.map((p) => ({ label: en ? p.labelEn ?? p.label : p.label, value: p.value, href: list(`tab=all&provider=${p.id}`) }))} /></CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title={translate("حسب التصنيف", "By category")} />
          <CardBody><BarList data={d.byCategory.map((p) => ({ label: en ? p.labelEn ?? p.label : p.label, value: p.value, href: list(`tab=all&category=${p.id}`) }))} /></CardBody>
        </Card>
      </div>

      <details className="mt-6 rounded-lg border border-line bg-surface px-5 py-4 text-sm">
        <summary className="cursor-pointer font-semibold text-ink-800">{translate("تعريفات المؤشرات", "Metric definitions")}</summary>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-ink-600 md:grid-cols-2">
          <div><dt className="inline font-medium text-ink-800">{translate("إجمالي الشكاوى: ", "Total complaints: ")}{" "}</dt><dd className="inline">{translate("الشكاوى المقدمة خلال الفترة (حسب تاريخ التقديم).", "Complaints submitted during the selected period.")}</dd></div>
          <div><dt className="inline font-medium text-ink-800">{translate("متوسط مدة المعالجة: ", "Average resolution time: ")}{" "}</dt><dd className="inline">{translate("متوسط الأيام من التقديم إلى الإغلاق، للشكاوى المغلقة فقط.", "Average days from submission to closure for closed complaints.")}</dd></div>
          <div><dt className="inline font-medium text-ink-800">{translate("نسبة الإغلاق: ", "Closure rate: ")}{" "}</dt><dd className="inline">{translate("المغلقة ÷ (الإجمالي − المرفوضة شكلاً).", "Closed ÷ (total − ineligible complaints).")}</dd></div>
          <div><dt className="inline font-medium text-ink-800">{translate("قرارات لصالح المستفيد: ", "Decisions in favor of the beneficiary: ")}{" "}</dt><dd className="inline">{translate("(قبول كلي + قبول جزئي) ÷ جميع القرارات الصادرة.", "(Full acceptance + partial acceptance) ÷ all decisions issued.")}</dd></div>
          <div><dt className="inline font-medium text-ink-800">{translate("طلبات إفادة متأخرة: ", "Overdue response requests: ")}{" "}</dt><dd className="inline">{translate("طلبات مفتوحة تجاوزت موعد الرد (حالياً، بغض النظر عن الفترة).", "Open requests past their response deadline, across all periods.")}</dd></div>
          <div><dt className="inline font-medium text-ink-800">{translate("تنفيذ متأخر: ", "Overdue implementation: ")}{" "}</dt><dd className="inline">{translate("شكاوى بانتظار التنفيذ تجاوزت مهلة التنفيذ (حالياً).", "Complaints awaiting implementation past their current deadline.")}</dd></div>
        </dl>
      </details>
    </>
  );
}
