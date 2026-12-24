import Link from "next/link";
import { Inbox } from "lucide-react";
import { Table, THead, Th, Tr, Td, Pagination, type SP } from "@/components/ui/Table";
import { StatusBadge, OverdueBadge, VisitorBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { fmtDateCompact, fmtRelative } from "@/lib/format";
import type { ComplaintRow } from "@/server/services/complaints";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { refName, subjectOf, personName } from "@/lib/i18n/labels";

type Col = "provider" | "category" | "beneficiary" | "researcher" | "updated";

/** Complaint list used by every role; columns are chosen per role so nothing private leaks (BR-PRV-01). */
export async function ComplaintTable({
  rows, total, page, pageSize, path, sp, hrefBase, cols = ["provider", "category"], publicView, empty, emptyAction,
}: {
  rows: ComplaintRow[]; total: number; page: number; pageSize: number; path: string; sp: SP; hrefBase: string; cols?: Col[]; publicView?: boolean; empty?: string; emptyAction?: React.ReactNode;
}) {
  const { locale } = await getPreferences();
  const t = translator(locale);
  if (!rows.length) return <EmptyState icon={<Inbox className="size-5" strokeWidth={1.6} aria-hidden />} title={empty ?? t("لا توجد شكاوى مطابقة", "No matching complaints")} description={Object.keys(sp).some((k) => k !== "tab" && sp[k]) ? t("جرّب تعديل معايير البحث أو إزالة عوامل التصفية.", "Try changing your search or clearing the filters.") : undefined} action={emptyAction} />;
  const now = new Date();
  return (
    <>
      {/* Compact cells and a narrower minimum so the five beneficiary columns fit a 1024px screen
          without sideways scrolling; staff tables with more columns still scroll inside the card. */}
      <Table tableClassName="min-w-[600px] [&_td]:px-3 [&_th]:px-3">
        <THead>
          <Th sortKey="ref" path={path} sp={sp}>{t("الرقم المرجعي", "Reference")}</Th>
          <Th className="w-full min-w-[12rem]">{t("الموضوع", "Subject")}</Th>
          {cols.includes("provider") && <Th>{t("مقدم الخدمة", "Provider")}</Th>}
          {cols.includes("category") && <Th className="hidden xl:table-cell">{t("التصنيف", "Category")}</Th>}
          {cols.includes("beneficiary") && <Th>{t("المستفيد", "Beneficiary")}</Th>}
          {cols.includes("researcher") && <Th>{t("الباحث", "Researcher")}</Th>}
          <Th sortKey="status" path={path} sp={sp}>{t("الحالة", "Status")}</Th>
          <Th sortKey="submitted" path={path} sp={sp}>{t("تاريخ التقديم", "Submitted")}</Th>
          {cols.includes("updated") && <Th sortKey="updated" path={path} sp={sp} className="hidden xl:table-cell">{t("آخر تحديث", "Last update")}</Th>}
        </THead>
        <tbody>
          {rows.map((c) => {
            const overdue = c.infoRequests.some((r) => r.dueDate < now) || (c.status === "PENDING_IMPLEMENTATION" && c.implementationDueDate && c.implementationDueDate < now);
            return (
              <Tr key={c.id}>
                <Td className="whitespace-nowrap">
                  <Link href={`${hrefBase}/${c.id}`} className="ltr num font-semibold text-brand-700 hover:underline">{c.referenceNo}</Link>
                </Td>
                <Td className="min-w-[12rem]">
                  <Link href={`${hrefBase}/${c.id}`} title={subjectOf(c, locale)} dir="auto" className="line-clamp-2 text-ink-900 hover:text-brand-700">{subjectOf(c, locale)}</Link>
                  {c.beneficiary.isVisitor && !publicView && <VisitorBadge label={t("مُضافة من زائر", "Visitor-submitted")} />}
                  {c.returnCount > 0 && !publicView && <span className="text-2xs text-warning-700">{c.returnCount === 1 ? t("أعادتها اللجنة مرة", "Returned by the committee once") : t(`أعادتها اللجنة ${c.returnCount} مرات`, `Returned by the committee ${c.returnCount} times`)}</span>}
                </Td>
                {cols.includes("provider") && <Td className="text-ink-700">{refName(c.provider, locale)}</Td>}
                {cols.includes("category") && <Td className="hidden whitespace-nowrap text-ink-600 xl:table-cell">{refName(c.category, locale)}</Td>}
                {cols.includes("beneficiary") && <Td className="whitespace-nowrap text-ink-700">{personName(c.beneficiary, locale)}</Td>}
                {cols.includes("researcher") && <Td className="whitespace-nowrap text-ink-700">{c.researcher ? personName(c.researcher, locale) : <span className="text-ink-400">{t("غير مسندة", "Unassigned")}</span>}</Td>}
                <Td className="whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <StatusBadge status={c.status} publicView={publicView} />
                    {overdue && !publicView && <OverdueBadge />}
                  </span>
                </Td>
                <Td className="num whitespace-nowrap text-ink-600">{fmtDateCompact(c.submittedAt, locale)}</Td>
                {cols.includes("updated") && <Td suppressHydrationWarning className="num hidden whitespace-nowrap text-ink-500 xl:table-cell">{fmtRelative(c.updatedAt, now, locale)}</Td>}
              </Tr>
            );
          })}
        </tbody>
      </Table>
      <Pagination page={page} pageSize={pageSize} total={total} path={path} sp={sp} />
    </>
  );
}
