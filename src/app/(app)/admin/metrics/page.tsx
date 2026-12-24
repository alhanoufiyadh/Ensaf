import Link from "next/link";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { Table, THead, Th, Tr, Td } from "@/components/ui/Table";
import { PeriodSwitch } from "@/components/ui/PeriodSwitch";
import { fmtDate, fmtNumber, DAY_MS } from "@/lib/format";
import { isPeriod, periodFrom } from "@/lib/period";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, subjectOf } from "@/lib/i18n/labels";
import { sp1, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("تفاصيل المؤشر", "Metric details") };
}

const METRICS = ["resolution", "closure", "upheld", "overdue-requests"] as const;
type Metric = (typeof METRICS)[number];

/** The records behind one dashboard metric, computed with the same definition and period. */
export default async function MetricDetail({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const m = sp1(sp, "m") as Metric;
  if (!METRICS.includes(m)) notFound();
  const period = isPeriod(sp1(sp, "period")) ? sp1(sp, "period")! : "all";
  const from = periodFrom(period).from;
  const inPeriod: Prisma.ComplaintWhereInput = from ? { submittedAt: { gte: from } } : {};
  const base = { provider: { select: { nameAr: true, nameEn: true } } } as const;
  const ref = (c: { id: number; referenceNo: string }) => <Link href={`/admin/complaints/${c.id}`} className="ltr num font-semibold text-brand-700 hover:underline">{c.referenceNo}</Link>;
  const back = { label: t("لوحة المتابعة", "Dashboard"), href: `/admin${period === "all" ? "" : `?period=${period}`}` };
  const periodNote = period === "all" ? t("كل الفترات", "All periods") : t(`آخر ${period} يومًا حسب تاريخ التقديم`, `Last ${period} days by submission date`);

  let title = "";
  let summary = "";
  let body: React.ReactNode = null;

  if (m === "resolution") {
    const rows = await db.complaint.findMany({ where: { ...inPeriod, status: "CLOSED", closedAt: { not: null } }, include: base, orderBy: { closedAt: "desc" } });
    const days = rows.map((c) => (c.closedAt!.getTime() - c.submittedAt.getTime()) / DAY_MS);
    const avg = days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
    title = t("متوسط مدة المعالجة", "Average resolution time");
    summary = avg === null ? "—" : t(`${fmtNumber(avg, 1)} يوم في المتوسط عبر ${rows.length} شكوى مغلقة`, `${fmtNumber(avg, 1)} days on average across ${rows.length} closed complaints`);
    body = (
      <Table>
        <THead><Th>{t("الشكوى", "Complaint")}</Th><Th>{t("مقدم الخدمة", "Provider")}</Th><Th>{t("التقديم", "Submitted")}</Th><Th>{t("الإغلاق", "Closed")}</Th><Th className="text-end">{t("المدة", "Duration")}</Th></THead>
        <tbody>{rows.map((c, i) => (
          <Tr key={c.id}><Td>{ref(c)}<span dir="auto" className="block max-w-[320px] truncate text-xs text-ink-600">{subjectOf(c, locale)}</span></Td><Td>{refName(c.provider, locale)}</Td><Td className="num">{fmtDate(c.submittedAt, locale)}</Td><Td className="num">{fmtDate(c.closedAt, locale)}</Td><Td className="num text-end font-semibold">{t(`${fmtNumber(days[i], 1)} يوم`, `${fmtNumber(days[i], 1)} days`)}</Td></Tr>
        ))}</tbody>
      </Table>
    );
    if (!rows.length) body = null;
  } else if (m === "closure") {
    const rows = await db.complaint.findMany({ where: { ...inPeriod, status: { not: "REJECTED" } }, include: base, orderBy: [{ status: "asc" }, { submittedAt: "desc" }] });
    const closed = rows.filter((c) => c.status === "CLOSED").length;
    title = t("نسبة الإغلاق", "Closure rate");
    summary = rows.length ? t(`${closed} مغلقة من ${rows.length} شكوى مقبولة شكلاً (${fmtNumber((closed / rows.length) * 100)}٪). المرفوضة شكلًا غير محسوبة.`, `${closed} closed of ${rows.length} eligible complaints (${fmtNumber((closed / rows.length) * 100)}%). Rejected complaints are excluded.`) : "—";
    body = rows.length ? (
      <Table>
        <THead><Th>{t("الشكوى", "Complaint")}</Th><Th>{t("مقدم الخدمة", "Provider")}</Th><Th>{t("الحالة", "Status")}</Th><Th>{t("محسوبة كـ", "Counted as")}</Th></THead>
        <tbody>{rows.sort((a, b) => Number(b.status === "CLOSED") - Number(a.status === "CLOSED")).map((c) => (
          <Tr key={c.id}><Td>{ref(c)}<span dir="auto" className="block max-w-[320px] truncate text-xs text-ink-600">{subjectOf(c, locale)}</span></Td><Td>{refName(c.provider, locale)}</Td><Td><StatusBadge status={c.status} /></Td><Td>{c.status === "CLOSED" ? <Badge tone="success" dot={false}>{t("مغلقة", "Closed")}</Badge> : <span className="text-xs text-ink-500">{t("مقبولة، لم تُغلق بعد", "Eligible, not closed yet")}</span>}</Td></Tr>
        ))}</tbody>
      </Table>
    ) : null;
  } else if (m === "upheld") {
    const rows = await db.decision.findMany({ where: { complaint: inPeriod }, include: { complaint: { select: { id: true, referenceNo: true, subject: true, subjectEn: true, provider: { select: { nameAr: true, nameEn: true } } } } }, orderBy: { issuedAt: "desc" } });
    const favour = rows.filter((d) => d.outcome !== "DISMISSED").length;
    title = t("قرارات لصالح المستفيد", "Decisions in favor of the beneficiary");
    summary = rows.length ? t(`${favour} من ${rows.length} قرار بقبول كلي أو جزئي (${fmtNumber((favour / rows.length) * 100)}٪)`, `${favour} of ${rows.length} decisions fully or partly upheld (${fmtNumber((favour / rows.length) * 100)}%)`) : "—";
    body = rows.length ? (
      <Table>
        <THead><Th>{t("رقم القرار", "Decision no.")}</Th><Th>{t("الشكوى", "Complaint")}</Th><Th>{t("مقدم الخدمة", "Provider")}</Th><Th>{t("تاريخ القرار", "Issued")}</Th><Th>{t("النتيجة", "Outcome")}</Th></THead>
        <tbody>{rows.map((d) => (
          <Tr key={d.id}><Td className="ltr num">{d.decisionNo}</Td><Td>{ref(d.complaint)}</Td><Td>{refName(d.complaint.provider, locale)}</Td><Td className="num">{fmtDate(d.issuedAt, locale)}</Td><Td><Badge tone={d.outcome === "DISMISSED" ? "neutral" : "success"} dot={false}>{L.outcome(d.outcome)}</Badge></Td></Tr>
        ))}</tbody>
      </Table>
    ) : null;
  } else {
    const now = new Date();
    const rows = await db.infoRequest.findMany({ where: { status: "OPEN", dueDate: { lt: now } }, include: { complaint: { select: { id: true, referenceNo: true, subject: true, subjectEn: true } }, provider: { select: { nameAr: true, nameEn: true } }, department: { select: { nameAr: true, nameEn: true } } }, orderBy: { dueDate: "asc" } });
    title = t("طلبات إفادة متأخرة", "Overdue response requests");
    summary = t(`${rows.length} طلب مفتوح تجاوز موعد الرد (حاليًا، لكل الفترات)`, `${rows.length} open requests past their due date (now, across all periods)`);
    body = rows.length ? (
      <Table>
        <THead><Th>{t("الشكوى", "Complaint")}</Th><Th>{t("موجه إلى", "Addressed to")}</Th><Th>{t("موعد الرد", "Due")}</Th><Th className="text-end">{t("التأخر", "Late by")}</Th></THead>
        <tbody>{rows.map((r) => (
          <Tr key={r.id}><Td>{ref(r.complaint)}<span dir="auto" className="block max-w-[320px] truncate text-xs text-ink-600">{r.question}</span></Td><Td>{r.provider ? refName(r.provider, locale) : r.department ? refName(r.department, locale) : t("المستفيد", "Beneficiary")}</Td><Td className="num">{fmtDate(r.dueDate, locale)}</Td><Td className="num text-end font-semibold text-danger-700">{t(`${Math.ceil((now.getTime() - r.dueDate.getTime()) / DAY_MS)} يوم`, `${Math.ceil((now.getTime() - r.dueDate.getTime()) / DAY_MS)} days`)}</Td></Tr>
        ))}</tbody>
      </Table>
    ) : null;
  }

  return (
    <>
      <PageHeader
        crumbs={[back, { label: title }]}
        title={title}
        description={m === "overdue-requests" ? undefined : periodNote}
        actions={m === "overdue-requests" ? undefined : <PeriodSwitch active={period} path="/admin/metrics" sp={sp} />}
      />
      <Card>
        <CardHeader title={summary} />
        {body ?? <EmptyState title={t("لا توجد سجلات لهذا المؤشر في الفترة المحددة", "No records for this metric in the selected period")} />}
      </Card>
    </>
  );
}
