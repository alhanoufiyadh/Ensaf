import Link from "next/link";
import type { Metadata } from "next";
import { AlarmClock, CheckCircle2, FolderOpen } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { BUCKETS, researcherInbox, researcherKpis } from "@/server/services/research-inbox";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/Badge";
import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { FilterBar } from "@/components/ui/FilterBar";
import { fmtDate, fmtNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, subjectOf } from "@/lib/i18n/labels";
import { SECTORS, STUDY_SLA_DAYS } from "@/lib/constants";
import { sp1, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("مساحة العمل", "Workspace") };
}

const ACTIVE_STATUSES = ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION", "IMPLEMENTATION_REPORTED"];

export default async function ResearcherHome({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("RESEARCHER");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const filters = {
    q: sp1(sp, "q")?.trim() || undefined,
    sector: SECTORS.includes(sp1(sp, "sector") as never) ? sp1(sp, "sector") : undefined,
    provider: Number(sp1(sp, "provider")) || undefined,
    status: sp1(sp, "status") || undefined,
    overdue: sp1(sp, "overdue") === "1",
  };
  const [inbox, kpi, providers] = await Promise.all([
    researcherInbox(me.id, filters),
    researcherKpis(me.id),
    db.serviceProvider.findMany({ where: { complaints: { some: { researcherId: me.id } } }, select: { id: true, nameAr: true, nameEn: true }, orderBy: { nameAr: "asc" } }),
  ]);
  const org = t(me.orgName ?? "", me.orgNameEn ?? "");
  const monthFrom = kpi.monthStart.toISOString().slice(0, 10);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader
        title={t("مساحة عملي", "My workspace")}
        description={`${org ? `${org} — ` : ""}${t(`صندوق العمل مرتب حسب أقرب موعد. هدف الدراسة الداخلي ${STUDY_SLA_DAYS} يومًا من الإسناد.`, `Your work inbox, nearest deadline first. Internal study target: ${STUDY_SLA_DAYS} days from assignment.`)}`}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("الحالات المفتوحة", "Open cases")} value={fmtNumber(kpi.open)} icon={<FolderOpen className="size-5" aria-hidden />} href="/researcher/complaints?tab=open" />
        <StatCard label={t("المتأخرة", "Overdue")} value={fmtNumber(kpi.overdue)} icon={<AlarmClock className="size-5" aria-hidden />} emphasis={kpi.overdue ? "danger" : undefined} href="/researcher?overdue=1#inbox" />
        <StatCard label={t("أُغلقت هذا الشهر", "Closed this month")} value={fmtNumber(kpi.closedThisMonth)} icon={<CheckCircle2 className="size-5" aria-hidden />} href={`/researcher/complaints?tab=done&closedFrom=${monthFrom}`} />
      </div>

      <p className="mt-3 text-sm text-ink-600">
        <span className="font-semibold text-ink-800">{t(`${fmtNumber(kpi.open)} حالات مفتوحة:`, `${fmtNumber(kpi.open)} open cases:`)}</span>{" "}
        {[
          [kpi.breakdown.needsMe, t("تحتاج إجراءً منك", "need your action"), "#inbox"],
          [kpi.breakdown.waiting, t("بانتظار طرف آخر", "waiting on someone else"), "#inbox"],
          [kpi.breakdown.committee, t("لدى اللجنة", "with the committee"), "/researcher/complaints?tab=committee"],
          [kpi.breakdown.later, t("في مراحل لاحقة", "in later stages"), "/researcher/complaints?tab=open"],
        ].map(([n, label, href], i) => <span key={String(label)}>{i > 0 && " · "}<Link href={String(href)} className="link"><span className="num">{fmtNumber(Number(n))}</span> {label}</Link></span>)}
        <span className="mt-1 block text-xs text-ink-500">{t("صندوق العمل أدناه يعرض الحالات التي ما زالت لديك فقط؛ ما أُحيل إلى اللجنة أو تجاوزها يظهر في «الشكاوى المسندة».", "The work inbox below lists only cases still with you. Cases sent to the committee or beyond appear under Assigned complaints.")}</span>
      </p>

      <Card className="mt-6" id="inbox">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold text-ink-900">{t("صندوق العمل", "Work inbox")}</h2>
          <p className="mt-0.5 text-xs text-ink-500">{t("كل حالة في المجموعة التي تنتظرها الآن، مع موعدها.", "Each case sits in the group it is waiting on now, with its deadline.")}</p>
        </div>
        <FilterBar
          path="/researcher"
          sp={sp}
          searchPlaceholder={t("الرقم المرجعي أو الموضوع", "Reference or subject")}
          filters={[
            { type: "select", name: "sector", label: t("القطاع", "Sector"), options: SECTORS.map((s) => ({ value: s, label: L.sector(s) })) },
            { type: "select", name: "provider", label: t("مقدم الخدمة", "Provider"), options: providers.map((p) => ({ value: String(p.id), label: refName(p, locale) })) },
            { type: "select", name: "status", label: t("الحالة", "Status"), options: ACTIVE_STATUSES.map((s) => ({ value: s, label: L.status(s) })) },
            { type: "select", name: "overdue", label: t("التأخر", "Delay"), options: [{ value: "1", label: t("المتأخرة فقط", "Overdue only") }] },
          ]}
        />
        <div className="grid gap-px bg-line lg:grid-cols-2">
          {BUCKETS.map((b) => {
            const items = inbox.filter((i) => i.bucket === b.key);
            return (
              <section key={b.key} aria-labelledby={`bucket-${b.key}`} className="bg-surface">
                <header className="flex items-baseline justify-between gap-2 px-5 pb-2 pt-4">
                  <h3 id={`bucket-${b.key}`} className="text-sm font-semibold text-ink-900">
                    {t(...b.title)} <span className="num ms-1 rounded-full bg-ink-900/[0.06] px-2 py-0.5 text-2xs text-ink-700">{items.length}</span>
                  </h3>
                  {items.some((i) => i.overdue) && <span className="text-2xs font-semibold text-danger-700">{t(`${items.filter((i) => i.overdue).length} متأخرة`, `${items.filter((i) => i.overdue).length} overdue`)}</span>}
                </header>
                <p className="px-5 text-2xs text-ink-500">{t(...b.hint)}</p>
                {items.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-ink-500">{filtered ? t("لا توجد حالات مطابقة.", "No matching cases.") : t("لا شيء هنا الآن.", "Nothing here right now.")}</p>
                ) : (
                  <ul className="mt-2 divide-y divide-line">
                    {items.map((i) => (
                      <li key={i.id}>
                        <Link href={`/researcher/complaints/${i.id}`} className={cn("block px-5 py-3 hover:bg-ink-900/[0.03] focus-visible:bg-ink-900/[0.03]", i.overdue && "border-s-4 border-danger-600", !i.overdue && i.dueSoon && "border-s-4 border-warning-600")}>
                          <span className="flex flex-wrap items-center justify-between gap-2">
                            <span className="ltr num text-xs font-semibold text-brand-700">{i.referenceNo}</span>
                            <DeadlineBadge dueDate={i.due} />
                          </span>
                          <span dir="auto" className="mt-1 line-clamp-1 block text-sm font-medium text-ink-900">{subjectOf(i, locale)}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-2 text-2xs text-ink-500">
                            <span>{refName(i.provider, locale)}</span>
                            <span aria-hidden>·</span>
                            <StatusBadge status={i.status} />
                            <span>
                              {i.dueKind === "study" ? t("هدف الدراسة", "Study target") : t("موعد الرد", "Reply due")} <span className="num">{fmtDate(i.due, locale)}</span>
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </Card>
    </>
  );
}
