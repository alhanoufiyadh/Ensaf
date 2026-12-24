import type { Metadata } from "next";
import { Download, Printer } from "lucide-react";
import Link from "next/link";
import { X } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { listComplaints } from "@/server/services/complaints";
import { StatusBadge } from "@/components/ui/Badge";
import { withParams } from "@/lib/url";
import { SECTORS } from "@/lib/constants";
import { refName, subjectOf } from "@/lib/i18n/labels";
import { cn } from "@/lib/cn";
import { getAdminDashboard, outcomeDistribution, providerPerformance, reportKpis } from "@/server/services/analytics";
import { StatCard } from "@/components/ui/StatCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Table, THead, Th, Tr, Td } from "@/components/ui/Table";
import { BarList } from "@/components/charts/BarList";
import { buttonClass } from "@/components/ui/Button";
import { PERIODS, PeriodSwitch } from "@/components/ui/PeriodSwitch";
import { rangeQuery, reportRange } from "@/lib/period";
import { fmtNumber } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels } from "@/lib/i18n/labels";
import { sp1, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("التقارير", "Reports") };
}

export default async function Reports({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const en = locale === "en";
  const sp = await searchParams;
  const rr = reportRange((k) => sp1(sp, k));
  const period = rr.custom ? "" : rr.period;
  const p = rr.range;
  const allCols = sp1(sp, "cols") === "all";
  const [perf, outcomes, d] = await Promise.all([providerPerformance(p), outcomeDistribution(p), getAdminDashboard(p)]);
  // Drill-down filters, all kept in the URL so back/forward and refresh restore the view.
  const fProvider = Number(sp1(sp, "provider")) || undefined;
  const fSector = SECTORS.includes(sp1(sp, "sector") as never) ? sp1(sp, "sector") : undefined;
  const fCategory = Number(sp1(sp, "category")) || undefined;
  const fStatus = sp1(sp, "status") || undefined;
  const filterSp: SP = { provider: fProvider ? String(fProvider) : undefined, sector: fSector, category: fCategory ? String(fCategory) : undefined, status: fStatus, ...rr.params };
  const drill = await listComplaints(me, { ...filterSp, page: "1" }, {}, 15);
  const [byCat, byStatus, cats, providersAll] = await Promise.all([
    db.complaint.groupBy({ by: ["categoryId"], where: drill.where, _count: { _all: true } }),
    db.complaint.groupBy({ by: ["status"], where: drill.where, _count: { _all: true } }),
    db.complaintCategory.findMany({ select: { id: true, nameAr: true, nameEn: true } }),
    db.serviceProvider.findMany({ select: { id: true, nameAr: true, nameEn: true } }),
  ]);
  const kpi = await reportKpis(drill.where);
  const catName = new Map(cats.map((c) => [c.id, refName(c, locale)]));
  const toggle = (k: string, v: string, cur?: string) => withParams("/admin/reports", sp, { [k]: cur === v ? undefined : v }) + "#drill";
  const chips = [
    fProvider && { k: "provider", label: refName(providersAll.find((x) => x.id === fProvider) ?? { nameAr: "?", nameEn: "?" }, locale) },
    fSector && { k: "sector", label: L.sector(fSector) },
    fCategory && { k: "category", label: catName.get(fCategory) ?? "?" },
    fStatus && { k: "status", label: L.status(fStatus) },
  ].filter(Boolean) as { k: string; label: string }[];
  const periodLabel = rr.custom
    ? t(`من ${rr.from ?? "البداية"} إلى ${rr.to ?? "اليوم"}`, `${rr.from ?? "Start"} to ${rr.to ?? "today"}`)
    : rr.period === "all" ? null : t(`آخر ${PERIODS.find((x) => x.key === rr.period)!.label}`, `Last ${PERIODS.find((x) => x.key === rr.period)!.labelEn}`);
  const anyFilter = chips.length > 0 || periodLabel !== null;
  const csvQs = new URLSearchParams(Object.entries({ group: "all", ...filterSp }).filter(([, v]) => v) as [string, string][]).toString();
  const listQs = new URLSearchParams(Object.entries(filterSp).filter(([, v]) => v) as [string, string][]).toString();
  const perfShown = perf.filter((r) => (!fSector || r.sector === fSector));
  const sec = allCols ? "" : "hidden md:table-cell";
  const n = (v: number | null, digits = 0, suffix = "") => (v === null ? "—" : `${fmtNumber(v, digits)}${suffix}`);
  const rq = rangeQuery(rr.params);
  const qs = rq ? `?${rq}` : "";
  return (
    <>
      <PageHeader
        title={t("التقارير", "Reports")}
        description={t("تقارير الأداء لمقدمي الخدمات والقرارات للفترة المحددة. استخدم «تصدير» لتنزيل Excel أو PDF أو CSV.", "Provider performance and decisions for the selected period. Use “Export” for Excel, PDF or CSV.")}
        actions={
          <>
            <PeriodSwitch active={period} path="/admin/reports" sp={{ ...sp, from: undefined, to: undefined }} />
            <details className="group relative">
              <summary className={cn(buttonClass("secondary", "sm"), "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}><Download className="size-4" aria-hidden /> {t("تصدير", "Export")}</summary>
              <ul className="absolute end-0 z-20 mt-1 w-72 divide-y divide-line rounded-lg border border-line bg-surface text-sm shadow-lg">
                {[
                  { href: `/api/reports/export/xlsx${qs}`, name: "Excel", note: t("تقرير الفترة كاملة لكل القطاعات", "Whole period, all sectors") }, // i18n-ignore: product name
                  { href: `/api/reports/export/pdf${qs}`, name: "PDF", note: t("تقرير الفترة كاملة لكل القطاعات", "Whole period, all sectors") },
                  { href: `/api/reports/providers.csv?${rangeQuery({ ...rr.params, sector: fSector })}`, name: t("أداء المقدمين (CSV)", "Provider performance (CSV)"), note: t("يتبع الفترة والقطاع", "Follows the period and sector") },
                  { href: `/api/reports/complaints.csv?${csvQs}`, name: chips.length ? t("الشكاوى المصفّاة (CSV)", "Filtered complaints (CSV)") : t("الشكاوى (CSV)", "Complaints (CSV)"), note: t("يتبع كل عوامل التصفية", "Follows every filter") },
                ].map((x) => (
                  <li key={x.href}><a href={x.href} className="block px-4 py-2.5 hover:bg-subtle"><span className="font-medium text-ink-900">{x.name}</span><span className="block text-xs text-ink-600">{x.note}</span></a></li>
                ))}
              </ul>
            </details>
          </>
        }
      />
      <form method="get" action="/admin/reports" className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface px-4 py-3">
        {Object.entries({ provider: filterSp.provider, sector: fSector, category: filterSp.category, status: fStatus, cols: allCols ? "all" : undefined }).filter(([, v]) => v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <label className="text-xs font-medium text-ink-600">{t("من تاريخ", "From")}
          <input type="date" name="from" defaultValue={rr.from} className="mt-1 block h-10 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink-900" />
        </label>
        <label className="text-xs font-medium text-ink-600">{t("إلى تاريخ", "To")}
          <input type="date" name="to" defaultValue={rr.to} className="mt-1 block h-10 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink-900" />
        </label>
        <button type="submit" className={buttonClass("secondary", "md")}>{t("تطبيق النطاق", "Apply range")}</button>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:justify-end" aria-label={t("عوامل التصفية المطبّقة", "Applied filters")}>
          {!anyFilter && <span className="text-xs text-ink-500">{t("لا توجد عوامل تصفية: كل الشكاوى في كل الفترات.", "No filters: all complaints, all periods.")}</span>}
          {periodLabel && (
            <Link href={withParams("/admin/reports", sp, { period: undefined, from: undefined, to: undefined })} aria-label={t(`إزالة الفترة: ${periodLabel}`, `Remove period: ${periodLabel}`)} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-800 hover:bg-brand-100">
              <bdi className="num">{periodLabel}</bdi> <X className="size-3.5" aria-hidden />
            </Link>
          )}
          {chips.map((c) => (
            <Link key={c.k} href={withParams("/admin/reports", sp, { [c.k]: undefined })} aria-label={t(`إزالة عامل التصفية: ${c.label}`, `Remove filter: ${c.label}`)} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-800 hover:bg-brand-100">
              <bdi>{c.label}</bdi> <X className="size-3.5" aria-hidden />
            </Link>
          ))}
          {anyFilter && <Link href="/admin/reports" className="link text-xs">{t("إعادة الضبط", "Reset")}</Link>}
        </div>
      </form>
      <Card>
        <CardHeader title={t("أداء مقدمي الخدمات", "Provider performance")} description={t("للشكاوى المقدمة خلال الفترة. اضغط اسم مقدم الخدمة أو القطاع لعرض شكاواه أدناه.", "For complaints submitted in the period. Select a provider or sector to see its complaints below.")} />
        <Table tableClassName={allCols ? "min-w-[860px]" : "min-w-[520px] md:min-w-[760px]"}>
          {/* Short headings; the first column stays in view while the table scrolls sideways. On small
              screens the secondary columns are hidden until "Show all columns" is chosen. */}
          <THead>
            <Th className="sticky start-0 z-10 bg-subtle">{t("مقدم الخدمة", "Provider")}</Th>
            <Th className={sec}>{t("القطاع", "Sector")}</Th>
            <Th className="text-center">{t("الشكاوى", "Complaints")}</Th>
            <Th className="text-center">{t("القرارات", "Decisions")}</Th>
            <Th className="text-center"><abbr title={t("نسبة القرارات الصادرة لصالح المستفيد", "Share of decisions in the beneficiary's favour")} className="no-underline">{t("لصالحه", "Upheld")}</abbr></Th>
            <Th className={cn("text-center", sec)}>{t("طلبات", "Requests")}</Th>
            <Th className={cn("text-center", sec)}><abbr title={t("متوسط مدة رد مقدم الخدمة على طلب الإفادة", "Average time for the provider to answer a request")} className="no-underline">{t("مدة الرد", "Avg. reply")}</abbr></Th>
            <Th className="text-center"><abbr title={t("ردود وصلت بعد المهلة", "Responses received after the deadline")} className="no-underline">{t("متأخرة", "Late")}</abbr></Th>
            <Th className={cn("text-center", sec)}><abbr title={t("قرارات تجاوز تنفيذها الموعد", "Decisions past their implementation date")} className="no-underline">{t("تنفيذ متأخر", "Late impl.")}</abbr></Th>
          </THead>
          <tbody>
            {perfShown.map((r) => (
              <Tr key={r.id} className={cn(fProvider === r.id && "bg-brand-50")}>
                <Td className={cn("sticky start-0 z-10 whitespace-nowrap font-medium text-ink-900", fProvider === r.id ? "bg-brand-50" : "bg-surface")}><Link href={toggle("provider", String(r.id), fProvider ? String(fProvider) : undefined)} aria-current={fProvider === r.id ? "true" : undefined} className="hover:text-brand-700 hover:underline">{en ? r.nameEn : r.name}</Link></Td>
                <Td className={cn("whitespace-nowrap text-ink-600", sec)}><Link href={toggle("sector", r.sector, fSector)} className="hover:text-brand-700 hover:underline">{L.sector(r.sector)}</Link></Td>
                <Td className="num text-center font-semibold">{r.complaints}</Td>
                <Td className="num text-center">{r.decisions}</Td>
                <Td className="num text-center">{n(r.upheldRate, 0, t("٪", "%"))}</Td>
                <Td className={cn("num text-center", sec)}>{r.requests}</Td>
                <Td className={cn("num whitespace-nowrap text-center", sec)}>{n(r.avgResponseDays, 1, t(" يوم", " d"))}</Td>
                <Td className={`num text-center ${r.lateResponses ? "font-semibold text-danger-600" : "text-ink-500"}`}>{r.lateResponses}</Td>
                <Td className={cn(`num text-center ${r.overdueImpl ? "font-semibold text-danger-600" : "text-ink-500"}`, sec)}>{r.overdueImpl}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
        <div className="border-t border-line px-5 py-2.5 text-xs md:hidden">
          <Link href={withParams("/admin/reports", sp, { cols: allCols ? undefined : "all" })} className="link">{allCols ? t("إخفاء الأعمدة الثانوية", "Hide secondary columns") : t("عرض كل الأعمدة", "Show all columns")}</Link>
        </div>
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("نتائج القرارات", "Decision outcomes")} description={t(`${fmtNumber(d.decisions)} قرار خلال الفترة`, `${fmtNumber(d.decisions)} decisions in the period`)} />
          <CardBody><BarList data={outcomes.map((o) => ({ label: L.outcome(o.outcome), value: o._count._all }))} unit={t("قرار", "decisions")} /></CardBody>
        </Card>
        <Card>
          <CardHeader title={t("حسب التصنيف", "By category")} description={t("ضمن عوامل التصفية الحالية. اضغط شريطًا للتصفية.", "Within the current filters. Select a bar to filter.")} />
          <CardBody><BarList data={byCat.sort((a, b) => b._count._all - a._count._all).map((c) => ({ label: catName.get(c.categoryId) ?? "?", value: c._count._all, href: toggle("category", String(c.categoryId), fCategory ? String(fCategory) : undefined), active: fCategory === c.categoryId }))} /></CardBody>
        </Card>
      </div>

      <section className="mt-6" aria-labelledby="mgmt-title">
        <h2 id="mgmt-title" className="mb-3 text-lg font-bold">{t("مؤشرات الأداء الإداري", "Management performance")}</h2>
        {/* Every figure below is computed from the complaints these filters select, and each one links to those complaints. */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t("متوسط مدة المعالجة", "Average resolution time")} value={kpi.avgResolutionDays === null ? "—" : `${fmtNumber(kpi.avgResolutionDays, 1)} ${t("يوماً", "days")}`} hint={t(`${fmtNumber(kpi.closed)} شكوى مغلقة`, `${fmtNumber(kpi.closed)} closed complaints`)} href={`/admin/complaints?tab=all&status=CLOSED&${listQs}`} />
          <StatCard label={t("الالتزام بالأهداف الداخلية", "On-target rate")} value={kpi.onTimeRate === null ? "—" : `${fmtNumber(kpi.onTimeRate, 0)}${t("٪", "%")}`} hint={t(`أُغلقت خلال ${kpi.targetDays} يوماً أو أقل (هدف تدريبي): ${fmtNumber(kpi.onTime)} من ${fmtNumber(kpi.closed)}`, `Closed within ${kpi.targetDays} days (training target): ${fmtNumber(kpi.onTime)} of ${fmtNumber(kpi.closed)}`)} href={`/admin/complaints?tab=all&status=CLOSED&${listQs}`} />
          <StatCard label={t("رضا المستفيدين", "Beneficiary satisfaction")} value={kpi.satisfaction === null ? "—" : `${fmtNumber(kpi.satisfaction, 1)} / 5`} hint={t(`${fmtNumber(kpi.satisfactionCount)} تقييم`, `${fmtNumber(kpi.satisfactionCount)} ratings`)} href={`/admin/complaints?tab=all&rated=1&${listQs}`} />
          <StatCard label={t("الشكاوى ضمن المرشحات", "Complaints in view")} value={fmtNumber(kpi.total)} hint={t("كل المؤشرات أدناه تخص هذه الشكاوى", "Every figure below covers these complaints")} href={`/admin/complaints?tab=all&${listQs}`} />
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title={t("الاتجاه عبر الزمن", "Trend over time")} description={t("الشكاوى المقدمة شهرياً. اضغط شهراً لعرض شكاواه.", "Complaints submitted per month. Select a month to open its complaints.")} />
            <CardBody><BarList data={kpi.trend.map((m) => ({ label: m.month, value: m.n, href: `/admin/complaints?tab=all&month=${m.month}&${listQs}` }))} /></CardBody>
          </Card>
          <Card>
            <CardHeader title={t("شكاوى متكررة (مقدم الخدمة × التصنيف)", "Recurring complaints (provider × category)")} description={t("تكرار شكويين أو أكثر بنفس المزود والتصنيف.", "Two or more complaints with the same provider and category.")} />
            <CardBody>
              {kpi.recurring.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">{t("لا توجد شكاوى متكررة ضمن المرشحات.", "No recurring complaints within the filters.")}</p> : (
                <BarList data={kpi.recurring.map((r) => ({ label: `${refName(kpi.providers.find((p) => p.id === r.providerId) ?? { nameAr: "?", nameEn: "?" }, locale)} · ${catName.get(r.categoryId) ?? "?"}`, value: r.n, href: `/admin/complaints?tab=all&provider=${r.providerId}&category=${r.categoryId}&${listQs}` }))} />
              )}
            </CardBody>
          </Card>
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title={t("تنفيذ القرارات حسب مقدم الخدمة", "Decision implementation by provider")} description={t("قرارات ملزمة (غير مرفوضة). «أُبلغ بتنفيذه» إقرار من مقدم الخدمة؛ «تم التحقق» بعد مراجعة الأدلة.", "Binding (not dismissed) decisions. “Reported” is the provider’s own statement; “Verified” means the evidence was checked.")} />
            <Table tableClassName="min-w-[460px]">
              <THead><Th>{t("مقدم الخدمة", "Provider")}</Th><Th className="text-center">{t("قرارات", "Decisions")}</Th><Th className="text-center">{t("أُبلغ بتنفيذه", "Reported")}</Th><Th className="text-center">{t("تم التحقق", "Verified")}</Th><Th className="text-center">{t("نسبة المُبلَّغ", "Reported rate")}</Th></THead>
              <tbody>{kpi.perProvider.length === 0 ? <Tr><Td colSpan={5} className="text-center text-ink-500">{t("لا توجد قرارات ضمن المرشحات.", "No decisions within the filters.")}</Td></Tr> : kpi.perProvider.map((r) => (
                <Tr key={r.id}>
                  <Td className="font-medium"><Link href={`/admin/complaints?tab=all&provider=${r.id}&${listQs}`} className="hover:text-brand-700 hover:underline">{en ? r.nameEn : r.name}</Link></Td>
                  <Td className="num text-center"><Link href={`/admin/complaints?tab=all&provider=${r.id}&status=DECISION_ISSUED,PENDING_IMPLEMENTATION,IMPLEMENTATION_REPORTED,RESOLVED,CLOSED&${listQs}`} className="hover:underline">{fmtNumber(r.binding)}</Link></Td>
                  <Td className="num text-center">{fmtNumber(r.implemented)}</Td>
                  <Td className="num text-center">{fmtNumber(r.verified)}</Td>
                  <Td className="num text-center">{n(r.rate, 0, t("٪", "%"))}</Td>
                </Tr>
              ))}</tbody>
            </Table>
          </Card>
          <Card>
            <CardHeader title={t("عبء الباحثين وأداؤهم", "Researcher workload and performance")} description={t("ضمن المرشحات الحالية. اضغط اسماً لعرض شكاواه.", "Within the current filters. Select a name to open their complaints.")} />
            <Table tableClassName="min-w-[460px]">
              <THead><Th>{t("الباحث", "Researcher")}</Th><Th className="text-center">{t("مسندة", "Assigned")}</Th><Th className="text-center">{t("مفتوحة", "Open")}</Th><Th className="text-center">{t("مغلقة", "Closed")}</Th><Th className="text-center">{t("متوسط الإغلاق (يوم)", "Avg. days to close")}</Th></THead>
              <tbody>{kpi.perResearcher.length === 0 ? <Tr><Td colSpan={5} className="text-center text-ink-500">{t("لا توجد شكاوى مسندة ضمن المرشحات.", "No assigned complaints within the filters.")}</Td></Tr> : kpi.perResearcher.map((r) => (
                <Tr key={r.id}>
                  <Td className="font-medium"><Link href={`/admin/complaints?tab=all&researcher=${r.id}&${listQs}`} className="hover:text-brand-700 hover:underline"><bdi>{en ? r.nameEn : r.name}</bdi></Link></Td>
                  <Td className="num text-center">{fmtNumber(r.assigned)}</Td><Td className="num text-center">{fmtNumber(r.open)}</Td><Td className="num text-center">{fmtNumber(r.closed)}</Td><Td className="num text-center">{n(r.avgDays, 1)}</Td>
                </Tr>
              ))}</tbody>
            </Table>
          </Card>
        </div>
      </section>

      <Card className="mt-6" id="drill">
        <CardHeader
          title={t("الشكاوى المطابقة", "Matching complaints")}
          description={t(`${fmtNumber(drill.total)} شكوى ضمن الفترة وعوامل التصفية`, `${fmtNumber(drill.total)} complaints in the period and filters`)}
        />
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 text-xs" aria-label={t("عوامل التصفية المطبّقة على هذه النتائج", "Filters applied to these results")}>
          <span className="font-medium text-ink-600">{t("المصفّاة بـ:", "Filtered by:")}</span>
          {!anyFilter && <span className="text-ink-600">{t("لا شيء (كل الشكاوى)", "Nothing (all complaints)")}</span>}
          {periodLabel && <span className="rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-800"><bdi className="num">{periodLabel}</bdi></span>}
          {chips.map((c) => <span key={c.k} className="rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-800"><bdi>{c.label}</bdi></span>)}
          
        </div>
        <div className="grid gap-6 p-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <p className="mb-2 text-xs font-medium text-ink-500">{t("حسب الحالة", "By status")}</p>
            <BarList data={byStatus.sort((a, b) => b._count._all - a._count._all).map((x) => ({ label: L.status(x.status), value: x._count._all, href: toggle("status", x.status, fStatus), active: fStatus === x.status }))} />
          </div>
          <div className="min-w-0">
            {drill.rows.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">{t("لا توجد شكاوى مطابقة.", "No matching complaints.")}</p> : (
              <ul className="divide-y divide-line rounded-md border border-line">
                {drill.rows.map((c) => (
                  <li key={c.id}>
                    <Link href={`/admin/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 hover:bg-ink-900/[0.03]">
                      <span className="min-w-0">
                        <span className="ltr num text-xs font-semibold text-brand-700">{c.referenceNo}</span>
                        <span dir="auto" className="block truncate text-sm text-ink-900">{subjectOf(c, locale)}</span>
                        <span className="text-2xs text-ink-500">{refName(c.provider, locale)} · {refName(c.category, locale)}</span>
                      </span>
                      <StatusBadge status={c.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {drill.total > drill.rows.length && <Link href={`/admin/complaints?${listQs}`} className="link mt-3 inline-block text-sm">{t(`عرض كل النتائج (${fmtNumber(drill.total)}) في قائمة الشكاوى`, `View all ${fmtNumber(drill.total)} in the complaints list`)}</Link>}
          </div>
        </div>
      </Card>
      <Card className="mt-6">
        <CardHeader title={t("المستندات القابلة للطباعة", "Printable documents")} />
        <CardBody className="flex flex-wrap items-center gap-3 text-sm text-ink-600">
          <Printer className="size-4 text-ink-400" aria-hidden />
          {t("يتوفر ملخص قابل للطباعة لكل شكوى، ونسخة رسمية من كل قرار، من صفحة الشكوى (زر «ملخص للطباعة»).", "Each complaint has a printable summary and each decision an official copy, from the complaint page (“Printable summary” button). Printed documents are in Arabic.")}
        </CardBody>
      </Card>
    </>
  );
}
