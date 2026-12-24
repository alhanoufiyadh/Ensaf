import Link from "next/link";
import { LinkButton } from "@/components/ui/Button";
import type { Metadata } from "next";
import { Clock3, Gavel, Inbox, TimerOff } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { dueText, fmtDate, fmtNumber } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, subjectOf } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الرئيسية", "Home") };
}

export default async function ProviderHome() {
  const me = await requireRole("PROVIDER_REP");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const pid = me.providerId ?? -1;
  const now = new Date();
  const [openReq, overdueReq, pending, overdueImpl, upcoming] = await Promise.all([
    db.infoRequest.findMany({ where: { providerId: pid, status: "OPEN" }, include: { complaint: { select: { referenceNo: true, subject: true, subjectEn: true } } }, orderBy: { dueDate: "asc" } }),
    db.infoRequest.count({ where: { providerId: pid, status: "OPEN", dueDate: { lt: now } } }),
    db.complaint.count({ where: { providerId: pid, status: "PENDING_IMPLEMENTATION" } }),
    db.complaint.count({ where: { providerId: pid, status: "PENDING_IMPLEMENTATION", implementationDueDate: { lt: now } } }),
    db.complaint.findMany({ where: { providerId: pid, status: "PENDING_IMPLEMENTATION" }, include: { decision: { select: { decisionNo: true } } }, orderBy: { implementationDueDate: "asc" } }),
  ]);
  const candidates = [
    ...openReq.map((r) => ({ kind: "request" as const, due: r.dueDate, ref: r.complaint.referenceNo, subject: r.complaint.subject, subjectEn: r.complaint.subjectEn, href: `/provider/requests/${r.id}` })),
    ...upcoming.filter((c) => c.implementationDueDate).map((c) => ({ kind: "decision" as const, due: c.implementationDueDate!, ref: c.decision?.decisionNo ?? c.referenceNo, subject: c.subject, subjectEn: c.subjectEn, href: `/provider/decisions/${c.id}` })),
  ].sort((a, b) => a.due.getTime() - b.due.getTime());
  const next = candidates[0] ? { ...candidates[0], overdue: candidates[0].due < now } : null;
  return (
    <>
      <PageHeader title={t(me.orgName ?? "مقدم الخدمة", me.orgNameEn ?? "Service provider")} description={t("طلبات الإفادة والقرارات الواجب تنفيذها. يُرجى الالتزام بالمواعيد المحددة.", "Response requests and decisions to implement. Please keep to the deadlines.")} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("طلبات بانتظار الرد", "Awaiting your response")} value={fmtNumber(openReq.length)} icon={<Inbox className="size-5" />} href="/provider/requests" />
        <StatCard label={t("طلبات متأخرة", "Overdue requests")} value={fmtNumber(overdueReq)} icon={<Clock3 className="size-5" />} emphasis={overdueReq ? "danger" : undefined} href="/provider/requests?overdue=1" />
        <StatCard label={t("قرارات بانتظار التنفيذ", "Decisions to implement")} value={fmtNumber(pending)} icon={<Gavel className="size-5" />} href="/provider/decisions" />
        <StatCard label={t("تنفيذ متأخر", "Overdue implementation")} value={fmtNumber(overdueImpl)} icon={<TimerOff className="size-5" />} emphasis={overdueImpl ? "danger" : undefined} href="/provider/decisions?overdue=1" />
      </div>
      {next && (
        <div className={`mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border px-5 py-4 ${next.overdue ? "border-danger-600/30 bg-danger-50" : "border-brand-600/25 bg-brand-50"}`}>
          <div className="min-w-0">
            <p className={`text-xs font-semibold ${next.overdue ? "text-danger-700" : "text-brand-800"}`}>{t("ابدأ بهذا", "Start here")} · {next.overdue ? t("متأخر", "Overdue") : t("الأقرب موعدًا", "Nearest deadline")}</p>
            <p className="mt-1 font-semibold text-ink-900">{next.kind === "request" ? t("الرد على طلب إفادة", "Answer a response request") : t("تنفيذ قرار والإبلاغ عنه", "Implement a decision and report it")} <span className="ltr num text-sm text-ink-600">{next.ref}</span></p>
            <p dir="auto" className="mt-0.5 truncate text-sm text-ink-700">{subjectOf(next, locale)}</p>
          </div>
          <LinkButton href={next.href} variant={next.overdue ? "danger" : "primary"}>{next.kind === "request" ? t("الرد الآن", "Respond now") : t("الإبلاغ عن التنفيذ", "Report implementation")}</LinkButton>
        </div>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("طلبات الإفادة المفتوحة", "Open response requests")} actions={<Link href="/provider/requests" className="link inline-flex min-h-6 min-w-6 items-center justify-center text-sm">{t("الكل", "All")}</Link>} />
          {openReq.length === 0 ? <EmptyState compact title={t("لا توجد طلبات مفتوحة", "No open requests")} /> : (
            <ul className="divide-y divide-line">
              {openReq.slice(0, 6).map((r) => { const d = dueText(r.dueDate, new Date(), locale); return (
                <li key={r.id}><Link href={`/provider/requests/${r.id}`} className="flex items-start justify-between gap-3 px-5 py-3 hover:bg-subtle">
                  <span className="min-w-0"><span className="ltr num text-xs font-semibold text-brand-700">{r.complaint.referenceNo}</span><span dir="auto" className="block truncate text-sm text-ink-900">{subjectOf(r.complaint, locale)}</span></span>
                  <Badge tone={d.overdue ? "danger" : "warning"}>{d.text}</Badge>
                </Link></li>
              ); })}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title={t("قرارات بانتظار التنفيذ", "Decisions to implement")} actions={<Link href="/provider/decisions" className="link inline-flex min-h-6 min-w-6 items-center justify-center text-sm">{t("الكل", "All")}</Link>} />
          {upcoming.length === 0 ? <EmptyState compact title={t("لا توجد قرارات بانتظار التنفيذ", "No decisions waiting for implementation")} /> : (
            <ul className="divide-y divide-line">
              {upcoming.slice(0, 6).map((c) => { const d = dueText(c.implementationDueDate!, new Date(), locale); return (
                <li key={c.id}><Link href={`/provider/decisions/${c.id}`} className="flex items-start justify-between gap-3 px-5 py-3 hover:bg-subtle">
                  <span className="min-w-0"><span className="ltr num text-xs font-semibold text-brand-700">{c.decision?.decisionNo}</span><span dir="auto" className="block truncate text-sm text-ink-900">{subjectOf(c, locale)}</span><span className="num text-2xs text-ink-500">{t("المهلة", "Deadline")} {fmtDate(c.implementationDueDate, locale)}</span></span>
                  <Badge tone={d.overdue ? "danger" : "warning"}>{d.text}</Badge>
                </Link></li>
              ); })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
