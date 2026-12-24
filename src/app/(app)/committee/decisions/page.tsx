import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { FilterBar } from "@/components/ui/FilterBar";
import { Table, THead, Th, Tr, Td, Pagination } from "@/components/ui/Table";
import { fmtDate } from "@/lib/format";
import { OUTCOMES, PAGE_SIZE } from "@/lib/constants";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, subjectOf } from "@/lib/i18n/labels";
import { sp1, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("القرارات الصادرة", "Issued decisions") };
}

export default async function CommitteeDecisions({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("COMMITTEE_MEMBER");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const q = sp1(sp, "q")?.trim();
  const outcome = sp1(sp, "outcome");
  const provider = Number(sp1(sp, "provider")) || undefined;
  const page = Math.max(1, Number(sp1(sp, "page") ?? 1) || 1);
  const where = {
    ...(outcome ? { outcome } : {}),
    complaint: { ...(provider ? { providerId: provider } : {}), ...(q && !/^DEC/i.test(q) ? { OR: [{ referenceNo: { contains: q.toUpperCase() } }, { subject: { contains: q } }] } : {}) },
    ...(q && /^DEC/i.test(q) ? { decisionNo: { contains: q.toUpperCase() } } : {}),
  };
  const [rows, total, providers] = await Promise.all([
    db.decision.findMany({ where, include: { complaint: { include: { provider: true } }, issuedBy: { select: { fullName: true, fullNameEn: true } } }, orderBy: { issuedAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.decision.count({ where }),
    db.serviceProvider.findMany({ orderBy: { nameAr: "asc" } }),
  ]);
  return (
    <>
      <PageHeader title={t("القرارات الصادرة", "Issued decisions")} description={t("سجل قرارات اللجنة للرجوع إليها وضمان اتساق القرارات في الحالات المتشابهة.", "The committee's decisions, for reference and for consistency across similar cases.")} />
      <Card>
        <FilterBar path="/committee/decisions" sp={sp} searchPlaceholder={t("رقم القرار أو الرقم المرجعي أو الموضوع", "Decision number, reference or subject")} filters={[
          { type: "select", name: "outcome", label: t("النتيجة", "Outcome"), options: OUTCOMES.map((o) => ({ value: o, label: L.outcome(o) })) },
          { type: "select", name: "provider", label: t("مقدم الخدمة", "Provider"), options: providers.map((p) => ({ value: String(p.id), label: refName(p, locale) })) },
        ]} />
        {rows.length === 0 ? <EmptyState title={t("لا توجد قرارات مطابقة", "No matching decisions")} /> : (
          <Table>
            <THead><Th>{t("رقم القرار", "Decision no.")}</Th><Th>{t("الشكوى", "Complaint")}</Th><Th>{t("مقدم الخدمة", "Provider")}</Th><Th>{t("النتيجة", "Outcome")}</Th><Th>{t("تاريخ القرار", "Decision date")}</Th><Th>{t("الحالة الحالية", "Current status")}</Th></THead>
            <tbody>
              {rows.map((d) => (
                <Tr key={d.id}>
                  <Td className="whitespace-nowrap"><Link href={`/committee/complaints/${d.complaintId}`} className="ltr num font-semibold text-brand-700 hover:underline">{d.decisionNo}</Link></Td>
                  <Td className="max-w-[300px]"><span className="ltr num text-xs text-ink-500">{d.complaint.referenceNo}</span><span dir="auto" className="line-clamp-1 block text-sm text-ink-900">{subjectOf(d.complaint, locale)}</span></Td>
                  <Td className="whitespace-nowrap text-ink-700">{refName(d.complaint.provider, locale)}</Td>
                  <Td className="whitespace-nowrap"><Badge tone={d.outcome === "DISMISSED" ? "neutral" : "success"} dot={false}>{L.outcome(d.outcome)}</Badge></Td>
                  <Td className="num whitespace-nowrap text-ink-600">{fmtDate(d.issuedAt, locale)}</Td>
                  <Td className="whitespace-nowrap"><StatusBadge status={d.complaint.status} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} path="/committee/decisions" sp={sp} />
      </Card>
    </>
  );
}
