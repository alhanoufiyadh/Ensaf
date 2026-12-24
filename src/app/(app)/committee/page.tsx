import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, Gavel, Hourglass, RotateCcw, Vote } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Badge } from "@/components/ui/Badge";
import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { EmptyState } from "@/components/ui/States";
import { FilterBar } from "@/components/ui/FilterBar";
import { LinkButton } from "@/components/ui/Button";
import { BarList } from "@/components/charts/BarList";
import { fmtDate, fmtNumber, DAY_MS } from "@/lib/format";
import { REMINDER_LEAD_MS } from "@/lib/deadline";
import { cn } from "@/lib/cn";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, subjectOf, personName } from "@/lib/i18n/labels";
import { COMMITTEE_SLA_DAYS, SECTORS } from "@/lib/constants";
import { sp1, withParams, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("قائمة اللجنة", "Committee queue") };
}

const clip = (s: string | null | undefined, n = 170) => (!s ? "" : s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);

export default async function CommitteeQueue({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("COMMITTEE_MEMBER");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const num = (k: string) => Number(sp1(sp, k)) || undefined;
  const sector = SECTORS.includes(sp1(sp, "sector") as never) ? sp1(sp, "sector") : undefined;
  const round = sp1(sp, "round");
  const q = sp1(sp, "q")?.trim();
  const sort = ["deadline", "date", "priority"].includes(sp1(sp, "sort") ?? "") ? sp1(sp, "sort")! : "deadline";
  const group = ["provider", "sector", "category", "researcher"].includes(sp1(sp, "group") ?? "") ? sp1(sp, "group")! : "";
  const monthAgo = new Date(Date.now() - 30 * DAY_MS);

  const base = { status: "COMMITTEE_REVIEW" };
  const [all, issued30, returned] = await Promise.all([
    db.complaint.findMany({
      where: base,
      include: {
        provider: { select: { id: true, nameAr: true, nameEn: true, sector: true } },
        category: { select: { id: true, nameAr: true, nameEn: true } },
        researcher: { select: { id: true, fullName: true, fullNameEn: true } },
        investigationReport: { select: { recommendedOutcome: true, recommendationText: true, recommendedAction: true, submittedAt: true } },
        infoRequests: { where: { targetType: "PROVIDER", status: "ANSWERED" }, select: { responseText: true, respondedAt: true }, orderBy: { respondedAt: "desc" }, take: 1 },
        votes: { select: { outcome: true, memberId: true } },
      },
    }),
    db.decision.count({ where: { issuedAt: { gte: monthAgo } } }),
    db.committeeReturn.count({ where: { createdAt: { gte: monthAgo } } }),
  ]);
  const now = Date.now();
  const myDecl = new Map((await db.committeeDeclaration.findMany({ where: { memberId: me.id, complaintId: { in: all.map((x) => x.id) } }, select: { complaintId: true, status: true } })).map((d) => [d.complaintId, d.status]));
  const cases = all.map((c) => {
    const arrived = c.investigationReport?.submittedAt ?? c.updatedAt;
    const due = new Date(arrived.getTime() + COMMITTEE_SLA_DAYS * DAY_MS);
    const overdue = due.getTime() < now;
    const dueSoon = !overdue && due.getTime() - now <= REMINDER_LEAD_MS;
    return { ...c, arrived, due, overdue, dueSoon, priority: (overdue ? 100 : dueSoon ? 50 : 0) + c.returnCount * 20 };
  });
  const filtered = cases.filter(
    (c) =>
      (!num("provider") || c.providerId === num("provider")) &&
      (!sector || c.provider.sector === sector) &&
      (!num("category") || c.categoryId === num("category")) &&
      (!num("researcher") || c.researcherId === num("researcher")) &&
      (!round || (round === "returned" ? c.returnCount > 0 : c.returnCount === 0)) &&
      (!q || c.referenceNo.includes(q.toUpperCase()) || c.subject.includes(q)),
  );
  filtered.sort((a, b) =>
    sort === "date" ? a.arrived.getTime() - b.arrived.getTime() : sort === "priority" ? b.priority - a.priority || a.due.getTime() - b.due.getTime() : a.due.getTime() - b.due.getTime(),
  );
  const uniq = <T extends { id: number }>(xs: T[]) => [...new Map(xs.map((x) => [x.id, x])).values()];
  const providers = uniq(cases.map((c) => c.provider));
  const categories = uniq(cases.map((c) => c.category));
  const researchers = uniq(cases.flatMap((c) => (c.researcher ? [c.researcher] : [])));
  const perProvider = providers
    .map((p) => ({ p, n: cases.filter((c) => c.providerId === p.id).length }))
    .sort((a, b) => b.n - a.n)
    .map(({ p, n }) => ({
      label: refName(p, locale),
      value: n,
      active: num("provider") === p.id,
      href: withParams("/committee", sp, { provider: num("provider") === p.id ? undefined : String(p.id) }) + "#queue",
    }));
  const groupKey = (c: (typeof cases)[number]): [string, string] =>
    group === "provider" ? [String(c.providerId), refName(c.provider, locale)]
      : group === "sector" ? [c.provider.sector, L.sector(c.provider.sector)]
      : group === "category" ? [String(c.categoryId), refName(c.category, locale)]
      : group === "researcher" ? [String(c.researcherId ?? 0), (c.researcher ? personName(c.researcher, locale) : t("بدون باحث", "No researcher"))]
      : ["all", ""];
  const groups = new Map<string, { title: string; items: typeof filtered }>();
  for (const c of filtered) {
    const [k, title] = groupKey(c);
    if (!groups.has(k)) groups.set(k, { title, items: [] });
    groups.get(k)!.items.push(c);
  }
  const overdueCount = cases.filter((c) => c.overdue).length;
  const Forward = locale === "ar" ? ArrowLeft : ArrowRight;

  return (
    <>
      <PageHeader
        title={t("بانتظار قرار اللجنة", "Awaiting committee decision")}
        description={t(`حالات اكتملت دراستها. مهلة القرار الداخلية ${COMMITTEE_SLA_DAYS} أيام من وصولها إلى اللجنة.`, `Cases whose study is complete. Internal decision target: ${COMMITTEE_SLA_DAYS} days from arrival at the committee.`)}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("بانتظار القرار", "Awaiting decision")} value={fmtNumber(cases.length)} hint={overdueCount ? t(`${overdueCount} متأخرة`, `${overdueCount} overdue`) : undefined} icon={<Hourglass className="size-5" aria-hidden />} emphasis={overdueCount ? "danger" : undefined} href="/committee?sort=deadline#queue" />
        <StatCard label={t("قرارات خلال 30 يومًا", "Decisions in the last 30 days")} value={fmtNumber(issued30)} icon={<Gavel className="size-5" aria-hidden />} href="/committee/decisions" />
        <StatCard label={t("أُعيدت للدراسة خلال 30 يومًا", "Returned for study in 30 days")} value={fmtNumber(returned)} hint={t("المعروضة مجددًا في القائمة", "Show resubmitted cases in the queue")} icon={<RotateCcw className="size-5" aria-hidden />} href="/committee?round=returned#queue" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card id="queue">
          <CardHeader title={t("قائمة الحالات", "Case queue")} description={t(`${filtered.length} من ${cases.length}`, `${filtered.length} of ${cases.length}`)} />
          <FilterBar
            path="/committee"
            sp={sp}
            keep={["sort", "group"]}
            searchPlaceholder={t("الرقم المرجعي أو الموضوع", "Reference or subject")}
            filters={[
              { type: "select", name: "sector", label: t("القطاع", "Sector"), options: SECTORS.map((s) => ({ value: s, label: L.sector(s) })) },
              { type: "select", name: "provider", label: t("مقدم الخدمة", "Provider"), options: providers.map((p) => ({ value: String(p.id), label: refName(p, locale) })) },
              { type: "select", name: "category", label: t("التصنيف", "Category"), options: categories.map((c) => ({ value: String(c.id), label: refName(c, locale) })) },
              { type: "select", name: "researcher", label: t("الباحث", "Researcher"), options: researchers.map((r) => ({ value: String(r.id), label: personName(r, locale) })) },
              { type: "select", name: "round", label: t("الحالة", "Status"), options: [{ value: "first", label: t("عرض أول", "First review") }, { value: "returned", label: t("أُعيدت بعد استكمال", "Resubmitted after return") }] },
            ]}
          />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-4 py-2.5 text-xs">
            <span className="text-ink-500">{t("الترتيب:", "Sort:")}</span>
            {([["deadline", t("أقرب مهلة", "Deadline")], ["date", t("تاريخ الوصول", "Date")], ["priority", t("الأولوية", "Priority")]] as const).map(([k, label]) => (
              <Link key={k} href={withParams("/committee", sp, { sort: k }) + "#queue"} aria-current={sort === k ? "true" : undefined} className={cn("inline-flex min-h-6 items-center rounded px-1.5 py-0.5", sort === k ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-ink-900/5")}>{label}</Link>
            ))}
            <span className="ms-3 text-ink-500">{t("التجميع:", "Group by:")}</span>
            {([["", t("بدون", "None")], ["provider", t("مقدم الخدمة", "Provider")], ["sector", t("القطاع", "Sector")], ["category", t("التصنيف", "Category")], ["researcher", t("الباحث", "Researcher")]] as const).map(([k, label]) => (
              <Link key={k || "none"} href={withParams("/committee", sp, { group: k || undefined }) + "#queue"} aria-current={group === k ? "true" : undefined} className={cn("inline-flex min-h-6 items-center rounded px-1.5 py-0.5", group === k ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-ink-900/5")}>{label}</Link>
            ))}
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              title={cases.length ? t("لا توجد حالات مطابقة", "No matching cases") : t("لا توجد حالات بانتظار القرار", "No cases awaiting a decision")}
              action={cases.length ? <LinkButton href="/committee" variant="secondary" size="sm">{t("إزالة عوامل التصفية", "Clear filters")}</LinkButton> : undefined}
            />
          ) : (
            [...groups.entries()].map(([k, g]) => (
              <section key={k} aria-label={g.title || undefined}>
                {group && <h3 className="bg-ink-900/[0.03] px-5 py-2 text-xs font-semibold text-ink-700">{g.title} <span className="num text-ink-500">({g.items.length})</span></h3>}
                <ul className="divide-y divide-line">
                  {g.items.map((c) => {
                    const r = c.investigationReport;
                    const mine = c.votes.find((v) => v.memberId === me.id);
                    const decl = myDecl.get(c.id) ?? null; // details stay hidden until the member declares no conflict
                    return (
                      <li key={c.id} className={cn("px-5 py-4", c.overdue && "border-s-4 border-danger-600", !c.overdue && c.dueSoon && "border-s-4 border-warning-600")}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="ltr num text-xs font-semibold text-brand-700">{c.referenceNo}</span>
                            {c.returnCount > 0 && <Badge tone="warning" dot={false}>{t("مُعاد عرضها", "Resubmitted")}</Badge>}
                          </span>
                          <span className="flex items-center gap-2 text-2xs text-ink-500">
                            {t("مهلة القرار", "Decision due")} <span className="num">{fmtDate(c.due, locale)}</span>
                            <DeadlineBadge dueDate={c.due} />
                          </span>
                        </div>
                        {decl === "CLEAR" ? <p dir="auto" className="mt-1 font-medium text-ink-900">{subjectOf(c, locale)}</p> : <p className="mt-1 text-sm font-medium text-ink-700">{decl === "RECUSED" ? t("تنحّيت عن هذه الشكوى.", "You recused yourself from this complaint.") : t("التفاصيل مخفية حتى تُقرّ بعدم وجود تعارض مصالح.", "Details are hidden until you declare no conflict of interest.")}</p>}
                        <p className="mt-0.5 text-xs text-ink-500">{refName(c.provider, locale)} · {refName(c.category, locale)} · {t("الباحث:", "Researcher:")} {c.researcher?.fullName ?? "—"}</p>
                        {decl === "CLEAR" && <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                          <div>
                            <dt className="text-2xs font-semibold text-ink-500">{t("توصية الباحث", "Researcher's recommendation")}</dt>
                            <dd className="mt-0.5">
                              {r ? <Badge tone={r.recommendedOutcome === "DISMISSED" ? "neutral" : "success"} dot={false}>{L.outcome(r.recommendedOutcome)}</Badge> : "—"}
                              {r?.recommendationText && <span dir="auto" className="mt-1 block text-xs leading-relaxed text-ink-700">{clip(r.recommendationText, 120)}</span>}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-2xs font-semibold text-ink-500">{t("المعالجة أو التعويض المطلوب", "Requested remedy or compensation")}</dt>
                            <dd dir="auto" className="mt-0.5 text-xs leading-relaxed text-ink-700">{clip(r?.recommendedAction, 120) || t("لا يوجد (توصية بالرفض)", "None (dismissal recommended)")}</dd>
                          </div>
                          <div>
                            <dt className="text-2xs font-semibold text-ink-500">{t("رد مقدم الخدمة", "Provider's response")}</dt>
                            <dd dir="auto" className="mt-0.5 text-xs leading-relaxed text-ink-700">{clip(c.infoRequests[0]?.responseText, 120) || t("لم يُطلب أو لم يرد", "Not requested or not received")}</dd>
                          </div>
                        </dl>}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs text-ink-600">
                            <Vote className="size-3.5" aria-hidden />
                            {t(`${c.votes.length} من الأصوات`, `${c.votes.length} ${c.votes.length === 1 ? "vote" : "votes"}`)}
                            {mine ? <span className="font-semibold text-brand-700">· {t("صوّتَّ:", "You voted:")} {L.outcome(mine.outcome)}</span> : <span className="text-warning-700">· {t("لم تصوّت بعد", "You haven't voted")}</span>}
                          </span>
                          <LinkButton href={`/committee/complaints/${c.id}`} size="sm" icon={<Forward className="size-4" aria-hidden />}>{t("فتح ملف الحالة", "Open case file")}</LinkButton>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </Card>
        <Card className="h-fit">
          <CardHeader title={t("الحالات حسب مقدم الخدمة", "Cases by provider")} description={t("اضغط شريطًا لتصفية القائمة.", "Select a bar to filter the queue.")} />
          <CardBody>
            <BarList data={perProvider} unit={t("حالة", "cases")} emptyText={t("لا توجد حالات", "No cases")} />
            {num("provider") && <Link href={withParams("/committee", sp, { provider: undefined }) + "#queue"} className="link mt-3 inline-block text-xs">{t("إظهار كل مقدمي الخدمة", "Show all providers")}</Link>}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
