import type { Metadata } from "next";
import Link from "next/link";
import { Download, X } from "lucide-react";
import { monthRange } from "@/lib/period";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { countByTabs, listComplaints, lookups } from "@/server/services/complaints";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { FilterBar } from "@/components/ui/FilterBar";
import { sp1, withParams, type SP } from "@/lib/url";
import { ComplaintTable } from "@/components/complaint/ComplaintTable";
import { ADMIN_TABS } from "@/lib/status-groups";
import { STATUSES } from "@/server/workflow/transitions";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, personName } from "@/lib/i18n/labels";
import { buttonClass } from "@/components/ui/Button";
import { complaintScope } from "@/server/access";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الشكاوى", "Complaints") };
}

export default async function AdminComplaints({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const tab = ADMIN_TABS.find((x) => x.key === sp1(sp, "tab")) ?? ADMIN_TABS[0];
  const [list, lk, counts] = await Promise.all([
    listComplaints(me, sp, tab.where),
    lookups(),
    countByTabs(me, sp, ADMIN_TABS),
  ]);
  const path = "/admin/complaints";
  // Context filters that arrive from dashboard drill-downs; shown so the count is explainable.
  const period = sp1(sp, "period");
  const month = monthRange(sp1(sp, "month"));
  const od = sp1(sp, "overdue");
  const status = sp1(sp, "status");
  const chips = [
    period && period !== "all" && { k: "period", label: t(`آخر ${period} يومًا`, `Last ${period} days`) },
    month && { k: "month", label: new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", { month: "long", year: "numeric" }).format(month.start) },
    od === "impl" && { k: "overdue", label: t("تنفيذ متأخر", "Overdue implementation") },
    od === "requests" && { k: "overdue", label: t("طلبات إفادة متأخرة", "Overdue response requests") },
    status?.includes(",") && { k: "status", label: t("المفتوحة", "Open") },
    sp1(sp, "sector") && { k: "sector", label: L.sector(sp1(sp, "sector")!) },
  ].filter(Boolean) as { k: string; label: string }[];
  return (
    <>
      <PageHeader
        title={t("الشكاوى", "Complaints")}
        description={t("جميع الشكاوى الواردة مقسّمة حسب مرحلة العمل. ابحث بالرقم المرجعي أو الموضوع أو اسم المستفيد.", "All complaints, grouped by stage. Search by reference, subject or beneficiary name.")}
        actions={
          <a href={withParams("/api/reports/complaints.csv", sp, { tab: undefined, page: undefined, group: tab.key })} className={buttonClass("secondary", "sm")}>
            <Download className="size-4" aria-hidden /> {t("تصدير CSV", "Export CSV")}
          </a>
        }
      />
      <Tabs base={withParams(path, sp, { tab: undefined, page: undefined })} active={tab.key} tabs={ADMIN_TABS.map((x, i) => ({ key: x.key, label: t(x.label, x.labelEn), count: counts[i] }))} />
      <Card>
        <FilterBar
          path={path}
          sp={sp}
          keep={["tab", "period", "month", "sector"]}
          searchPlaceholder={t("الرقم المرجعي، الموضوع، اسم المستفيد", "Reference, subject, beneficiary name")}
          filters={[
            ...(tab.key === "all" ? [{ type: "select" as const, name: "status", label: t("الحالة", "Status"), options: STATUSES.map((s) => ({ value: s, label: L.status(s) })) }] : []),
            { type: "select", name: "provider", label: t("مقدم الخدمة", "Provider"), options: lk.providers.map((p) => ({ value: String(p.id), label: refName(p, locale) })) },
            { type: "select", name: "category", label: t("التصنيف", "Category"), options: lk.categories.map((c) => ({ value: String(c.id), label: refName(c, locale) })) },
            { type: "select", name: "researcher", label: t("الباحث", "Researcher"), options: lk.researchers.map((r) => ({ value: String(r.id), label: personName(r, locale) })) },
            { type: "select", name: "overdue", label: t("التأخر", "Delay"), options: [{ value: "1", label: t("المتأخرة فقط", "Overdue only") }] },
            { type: "date", name: "from", label: t("من تاريخ", "From") },
            { type: "date", name: "to", label: t("إلى تاريخ", "To") },
          ]}
        />
        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5 text-xs">
            <span className="text-ink-500">{t("مطبّق أيضًا:", "Also applied:")}</span>
            {chips.map((c) => (
              <Link key={c.k} href={withParams(path, sp, { [c.k]: undefined, page: undefined })} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 font-medium text-brand-800 hover:bg-brand-100" aria-label={t(`إزالة: ${c.label}`, `Remove: ${c.label}`)}>
                {c.label} <X className="size-3.5" aria-hidden />
              </Link>
            ))}
          </div>
        )}
        <ComplaintTable {...list} path={path} sp={sp} hrefBase="/admin/complaints" cols={["provider", "category", "beneficiary", "researcher", "updated"]} />
      </Card>
    </>
  );
}
