import Link from "next/link";
import type { Metadata } from "next";
import { Gavel } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { Table, THead, Th, Tr, Td } from "@/components/ui/Table";
import { dueText, fmtDate } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, subjectOf } from "@/lib/i18n/labels";
import { sp1, type SP } from "@/lib/url";
import { complaintScope } from "@/server/access";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("القرارات والتنفيذ", "Decisions and implementation") };
}
const TABS: { key: string; label: [string, string]; status: string[] }[] = [
  { key: "pending", label: ["بانتظار التنفيذ", "To implement"], status: ["PENDING_IMPLEMENTATION"] },
  { key: "review", label: ["قيد التحقق", "Being verified"], status: ["IMPLEMENTATION_REPORTED"] },
  { key: "done", label: ["منفذة", "Implemented"], status: ["RESOLVED", "CLOSED"] },
];

export default async function ProviderDecisions({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("PROVIDER_REP");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const tab = TABS.find((x) => x.key === sp1(sp, "tab")) ?? TABS[0];
  const base = { AND: [complaintScope(me), { decision: { outcome: { in: ["UPHELD", "PARTIALLY_UPHELD"] } } }] };
  const [rows, counts] = await Promise.all([
    db.complaint.findMany({ where: { AND: [base, { status: { in: tab.status } }, sp1(sp, "overdue") === "1" ? { status: "PENDING_IMPLEMENTATION", implementationDueDate: { lt: new Date() } } : {}] }, include: { decision: true }, orderBy: { implementationDueDate: "asc" } }),
    Promise.all(TABS.map((x) => db.complaint.count({ where: { AND: [base, { status: { in: x.status } }] } }))),
  ]);
  return (
    <>
      <PageHeader title={t("القرارات والتنفيذ", "Decisions and implementation")} description={t("القرارات الصادرة لصالح المستفيدين والواجب على جهتكم تنفيذها، مع إرفاق ما يثبت التنفيذ.", "Decisions in beneficiaries' favour that your organisation must implement, with evidence attached.")} />
      <Tabs base="/provider/decisions" active={tab.key} tabs={TABS.map((x, i) => ({ key: x.key, label: t(...x.label), count: counts[i] }))} />
      <Card>
        {rows.length === 0 ? <EmptyState icon={<Gavel className="size-5" strokeWidth={1.6} aria-hidden />} title={t("لا توجد قرارات في هذه القائمة", "No decisions in this list")} /> : (
          <Table>
            <THead><Th>{t("القرار", "Decision")}</Th><Th>{t("الشكوى", "Complaint")}</Th><Th>{t("النتيجة", "Outcome")}</Th><Th>{t("مهلة التنفيذ", "Deadline")}</Th><Th>{t("الحالة", "Status")}</Th></THead>
            <tbody>
              {rows.map((c) => { const d = c.status === "PENDING_IMPLEMENTATION" && c.implementationDueDate ? dueText(c.implementationDueDate, new Date(), locale) : null; return (
                <Tr key={c.id}>
                  <Td className="whitespace-nowrap"><Link href={`/provider/decisions/${c.id}`} className="ltr num font-semibold text-brand-700 hover:underline">{c.decision?.decisionNo}</Link><span className="num block text-2xs text-ink-500">{fmtDate(c.decision?.issuedAt, locale)}</span></Td>
                  <Td className="max-w-[320px]"><span className="ltr num text-xs text-ink-500">{c.referenceNo}</span><span dir="auto" className="line-clamp-1 block text-sm text-ink-900">{subjectOf(c, locale)}</span></Td>
                  <Td className="whitespace-nowrap text-ink-700">{L.outcome(c.decision!.outcome)}</Td>
                  <Td className="whitespace-nowrap"><span className="num">{fmtDate(c.implementationDueDate, locale)}</span>{d && <span className={d.overdue ? "block text-2xs font-semibold text-danger-600" : "block text-2xs text-ink-500"}>{d.text}</span>}</Td>
                  <Td className="whitespace-nowrap"><StatusBadge status={c.status} /></Td>
                </Tr>
              ); })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
