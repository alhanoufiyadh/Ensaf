import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { FilterBar } from "@/components/ui/FilterBar";
import { EmptyState } from "@/components/ui/States";
import { Table, THead, Th, Tr, Td, Pagination } from "@/components/ui/Table";
import { AUDIT_ACTION_LABELS } from "@/server/services/audit";
import { getPreferences } from "@/lib/preferences-server";
import { translator, type Locale } from "@/lib/preferences";
import { labels, personName } from "@/lib/i18n/labels";
import { localize } from "@/lib/i18n/messages";
import { fmtDateTime, DAY_MS } from "@/lib/format";
import { sp1, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("سجل التدقيق", "Audit log") };
}
const SIZE = 25;
const ENTITY_LABELS: Record<string, [string, string]> = {
  Complaint: ["شكوى", "Complaint"], User: ["مستخدم", "User"], InfoRequest: ["طلب إفادة", "Response request"], Attachment: ["مرفق", "Attachment"],
  Decision: ["قرار", "Decision"], InvestigationReport: ["نتائج دراسة", "Findings"], ImplementationReport: ["بلاغ تنفيذ", "Implementation report"],
  InternalNote: ["ملاحظة", "Note"], ServiceProvider: ["مقدم خدمة", "Service provider"], ComplaintCategory: ["تصنيف", "Category"],
  Department: ["إدارة", "Department"], Team: ["فريق", "Team"], Report: ["تقرير", "Report"],
};
const entityLabel = (e: string, locale: Locale) => (ENTITY_LABELS[e] ? ENTITY_LABELS[e][locale === "en" ? 1 : 0] : e);

function Diff({ oldValue, newValue, locale }: { oldValue: string | null; newValue: string | null; locale: Locale }) {
  const t = translator(locale);
  if (!oldValue && !newValue) return <span className="text-ink-400">—</span>;
  const parse = (s: string | null) => { try { return s ? (JSON.parse(s) as Record<string, unknown>) : {}; } catch { return {}; } };
  const o = parse(oldValue), n = parse(newValue);
  const keys = [...new Set([...Object.keys(o), ...Object.keys(n)])].filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k]) || !oldValue);
  return (
    <details className="text-2xs">
      <summary className="cursor-pointer text-brand-700">{keys.length} {oldValue ? t("تغيير", keys.length === 1 ? "change" : "changes") : t("قيمة", keys.length === 1 ? "value" : "values")}</summary>
      <dl className="ltr mt-1 space-y-0.5 text-left font-mono text-ink-600">
        {keys.slice(0, 12).map((k) => <div key={k}><dt className="inline font-semibold">{k}: </dt><dd className="inline">{oldValue && <><span className="text-danger-600 line-through">{JSON.stringify(o[k])}</span> → </>}<span className="text-brand-700">{JSON.stringify(n[k])}</span></dd></div>)}
      </dl>
    </details>
  );
}

export default async function Audit({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const q = sp1(sp, "q")?.trim();
  const page = Math.max(1, Number(sp1(sp, "page") ?? 1) || 1);
  const from = sp1(sp, "from"), to = sp1(sp, "to");
  let entityId: string | undefined;
  if (q && /^ENS-/i.test(q)) entityId = String((await db.complaint.findUnique({ where: { referenceNo: q.toUpperCase() } }))?.id ?? -1);
  const where: Prisma.AuditLogWhereInput = {
    ...(sp1(sp, "action") ? { action: sp1(sp, "action") } : {}),
    ...(sp1(sp, "entity") ? { entityType: sp1(sp, "entity") } : {}),
    ...(entityId ? { entityType: "Complaint", entityId } : q ? { user: { fullName: { contains: q } } } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(new Date(to).getTime() + DAY_MS - 1) } : {}) } } : {}),
  };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, include: { user: { select: { fullName: true, fullNameEn: true, role: true } } }, orderBy: { id: "desc" }, skip: (page - 1) * SIZE, take: SIZE }),
    db.auditLog.count({ where }),
  ]);
  return (
    <>
      <PageHeader title={t("سجل التدقيق", "Audit log")} description={t("سجل غير قابل للتعديل لكل إجراء: من نفّذه ومتى ومن أي عنوان، مع القيم قبل التغيير وبعده والسبب.", "A tamper-proof record of every action: who did it, when and from which address, with the values before and after and the reason.")} />
      <Card>
        <FilterBar path="/admin/audit" sp={sp} searchPlaceholder={t("اسم المستخدم أو رقم الشكوى ENS-…", "User name or complaint number ENS-…")} filters={[
          { type: "select", name: "action", label: t("الإجراء", "Action"), options: Object.keys(AUDIT_ACTION_LABELS).map((value) => ({ value, label: L.audit(value) })) },
          { type: "select", name: "entity", label: t("الكيان", "Record type"), options: Object.keys(ENTITY_LABELS).map((value) => ({ value, label: entityLabel(value, locale) })) },
          { type: "date", name: "from", label: t("من", "From") }, { type: "date", name: "to", label: t("إلى", "To") },
        ]} />
        {rows.length === 0 ? <EmptyState title={t("لا توجد سجلات مطابقة", "No matching records")} /> : (
          <Table>
            <THead><Th>{t("الوقت", "Time")}</Th><Th>{t("المستخدم", "User")}</Th><Th>{t("الإجراء", "Action")}</Th><Th>{t("الكيان", "Record")}</Th><Th>{t("السبب", "Reason")}</Th><Th>{t("القيم", "Values")}</Th><Th>{t("العنوان", "Address")}</Th></THead>
            <tbody>
              {rows.map((a) => (
                <Tr key={a.id}>
                  <Td className="num whitespace-nowrap text-xs text-ink-600">{fmtDateTime(a.createdAt, locale)}</Td>
                  <Td className="whitespace-nowrap">{a.user ? <>{personName(a.user, locale)}<span className="block text-2xs text-ink-500">{L.role(a.user.role)}</span></> : <span className="text-ink-500">{t("النظام", "System")}</span>}</Td>
                  <Td className="whitespace-nowrap text-ink-800">{L.audit(a.action)}</Td>
                  <Td className="whitespace-nowrap text-ink-600">{entityLabel(a.entityType, locale)} <span className="num text-2xs text-ink-400">#{a.entityId}</span></Td>
                  <Td className="max-w-[240px] text-xs text-ink-600"><span dir="auto">{localize(a.reason, locale) ?? "—"}</span></Td>
                  <Td className="max-w-[280px]"><Diff oldValue={a.oldValue} newValue={a.newValue} locale={locale} /></Td>
                  <Td className="ltr num text-2xs text-ink-400">{a.ipAddress ?? "—"}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={SIZE} total={total} path="/admin/audit" sp={sp} />
      </Card>
    </>
  );
}
