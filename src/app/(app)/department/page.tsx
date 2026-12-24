import Link from "next/link";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { AlarmClock, CheckCircle2, Timer } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Badge } from "@/components/ui/Badge";
import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { EmptyState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { fmtDate, fmtNumber, DAY_MS } from "@/lib/format";
import { cn } from "@/lib/cn";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, subjectOf, personName } from "@/lib/i18n/labels";
import { sp1, withParams, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("طلبات الرأي القانوني", "Legal opinion requests") };
}

const TABS: { key: string; label: [string, string]; where: Prisma.InfoRequestWhereInput }[] = [
  { key: "new", label: ["جديد", "New"], where: { status: "OPEN", reviewStartedAt: null } },
  { key: "review", label: ["قيد المراجعة", "Under review"], where: { status: "OPEN", reviewStartedAt: { not: null } } },
  { key: "submitted", label: ["أُرسل الرأي", "Opinion submitted"], where: { status: "ANSWERED" } },
  { key: "all", label: ["الكل", "All"], where: {} },
];

export default async function DepartmentHome({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("DEPARTMENT_REP");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const mine: Prisma.InfoRequestWhereInput = { departmentId: me.departmentId ?? -1, targetType: "DEPARTMENT" };
  const now = new Date();
  const explicitTab = TABS.find((x) => x.key === sp1(sp, "tab"));
  const [counts, overdue] = await Promise.all([
    Promise.all(TABS.map((x) => db.infoRequest.count({ where: { AND: [mine, x.where] } }))),
    db.infoRequest.count({ where: { AND: [mine, { status: "OPEN", dueDate: { lt: now } }] } }),
  ]);
  // Without an explicit choice, open on what needs action: overdue requests first, then new ones, then those under review.
  // An empty "New" tab is shown only when nothing is waiting.
  const overdueOnly = sp1(sp, "overdue") === "1" || (!explicitTab && sp1(sp, "overdue") !== "0" && overdue > 0);
  const tab = explicitTab ?? (overdueOnly ? TABS[3] : counts[0] > 0 ? TABS[0] : counts[1] > 0 ? TABS[1] : TABS[0]);
  const where: Prisma.InfoRequestWhereInput = { AND: [mine, tab.where, overdueOnly ? { status: "OPEN", dueDate: { lt: now } } : {}] };
  const [rows, answered] = await Promise.all([
    db.infoRequest.findMany({
      where,
      include: { complaint: { select: { id: true, referenceNo: true, subject: true, subjectEn: true, provider: { select: { nameAr: true, nameEn: true, sector: true } } } }, requestedBy: { select: { fullName: true, fullNameEn: true } } },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }],
      take: 100,
    }),
    db.infoRequest.findMany({ where: { AND: [mine, { status: "ANSWERED", respondedAt: { not: null } }] }, select: { createdAt: true, respondedAt: true } }),
  ]);
  const avgDays = answered.length ? answered.reduce((s, r) => s + (r.respondedAt!.getTime() - r.createdAt.getTime()), 0) / answered.length / DAY_MS : 0;
  const base = "/department";

  return (
    <>
      <PageHeader title={t("طلبات الرأي القانوني", "Legal opinion requests")} description={t(`طلبات الباحثين الموجهة إلى ${me.orgName ?? "الإدارة"}، الأقرب موعدًا أولًا.`, `Researchers' requests to ${me.orgNameEn ?? "your department"}, nearest deadline first.`)} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("آراء مكتملة", "Opinions completed")} value={fmtNumber(counts[2])} icon={<CheckCircle2 className="size-5" aria-hidden />} href={`${base}?tab=submitted`} />
        <StatCard label={t("متوسط مدة الرأي", "Average time to opinion")} value={answered.length ? t(`${avgDays.toFixed(1)} يوم`, `${avgDays.toFixed(1)} days`) : "—"} hint={t(`من ${answered.length} رأي مكتمل`, `Across ${answered.length} completed`)} icon={<Timer className="size-5" aria-hidden />} href={`${base}?tab=submitted`} />
        <StatCard label={t("متأخرة", "Overdue")} value={fmtNumber(overdue)} icon={<AlarmClock className="size-5" aria-hidden />} emphasis={overdue ? "danger" : undefined} href={`${base}?overdue=1`} />
      </div>
      <div className="mt-6">
        <Tabs base={withParams(base, sp, { tab: undefined, overdue: undefined })} active={overdueOnly && !sp1(sp, "tab") ? "" : tab.key} tabs={TABS.map((x, i) => ({ key: x.key, label: t(...x.label), count: counts[i] }))} />
      </div>
      <Card>
        {overdueOnly && (
          <p className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-danger-50 px-5 py-2.5 text-sm text-danger-700">
            {t("تُعرض الطلبات المتأخرة فقط.", "Showing overdue requests only.")}
            <Link href={base} className="link text-xs">{t("إظهار الكل", "Show all")}</Link>
          </p>
        )}
        {rows.length === 0 ? (
          <EmptyState title={t("لا توجد طلبات في هذه القائمة", "No requests in this list")} />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => {
              const late = r.status === "OPEN" && r.dueDate < now;
              const soon = r.status === "OPEN" && !late && r.dueDate.getTime() - now.getTime() <= 2 * DAY_MS;
              const state = r.status === "ANSWERED" ? ["success", t("أُرسل الرأي", "Opinion submitted")] : r.status === "CANCELLED" ? ["neutral", L.requestStatus(r.status)] : r.reviewStartedAt ? ["info", t("قيد المراجعة", "Under review")] : ["warning", t("جديد", "New")];
              return (
                <li key={r.id}>
                  <Link href={`${base}/requests/${r.id}`} className={cn("block px-5 py-4 hover:bg-ink-900/[0.03]", late && "border-s-4 border-danger-600", soon && "border-s-4 border-warning-600")}>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="ltr num text-xs font-semibold text-brand-700">{r.complaint.referenceNo}</span>
                        <Badge tone={state[0] as "success"} dot={false}>{state[1]}</Badge>
                      </span>
                      {r.status === "OPEN" ? <DeadlineBadge dueDate={r.dueDate} /> : <span className="num text-2xs text-ink-500">{r.respondedAt ? fmtDate(r.respondedAt, locale) : ""}</span>}
                    </span>
                    <span dir="auto" className="mt-1 line-clamp-1 block text-sm font-medium text-ink-900">{subjectOf(r.complaint, locale)}</span>
                    <span dir="auto" className="mt-1 line-clamp-2 block text-xs leading-relaxed text-ink-600">{r.question}</span>
                    <span className="mt-1 block text-2xs text-ink-500">{refName(r.complaint.provider, locale)} · {L.sector(r.complaint.provider.sector)} · {t("طلبه", "Requested by")} {personName(r.requestedBy, locale)} · <span className="num">{fmtDate(r.createdAt, locale)}</span></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
