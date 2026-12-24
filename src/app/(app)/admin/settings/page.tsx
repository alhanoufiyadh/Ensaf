import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { Badge } from "@/components/ui/Badge";
import { Table, THead, Th, Tr, Td } from "@/components/ui/Table";
import { RefEditor, RefToggle, type RefKind } from "@/components/admin/RefForms";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, refDescription } from "@/lib/i18n/labels";
import { sp1, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("البيانات المرجعية", "Reference data") };
}
const TABS: { key: RefKind; label: [string, string]; one: [string, string] }[] = [
  { key: "provider", label: ["مقدمو الخدمات", "Service providers"], one: ["مقدم خدمة", "service provider"] },
  { key: "category", label: ["تصنيفات الشكاوى", "Complaint categories"], one: ["تصنيف", "category"] },
  { key: "department", label: ["الإدارات الداخلية", "Internal departments"], one: ["إدارة", "department"] },
  { key: "team", label: ["فرق الدراسة", "Study teams"], one: ["فريق", "team"] },
];

export default async function Settings({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const tab = TABS.find((x) => x.key === sp1(sp, "tab")) ?? TABS[0];
  const one = t(...tab.one);
  const [providers, categories, departments, teams] = await Promise.all([
    db.serviceProvider.findMany({ include: { _count: { select: { complaints: true } } }, orderBy: { nameAr: "asc" } }),
    db.complaintCategory.findMany({ include: { _count: { select: { complaints: true } } }, orderBy: { id: "asc" } }),
    db.department.findMany({ include: { _count: { select: { infoRequests: true, users: true } } }, orderBy: { id: "asc" } }),
    db.team.findMany({ include: { _count: { select: { complaints: true, members: true } } }, orderBy: { id: "asc" } }),
  ]);
  const rows = { provider: providers, category: categories, department: departments, team: teams }[tab.key] as Array<{ id: number; nameAr: string; nameEn?: string | null; description?: string | null; descriptionEn?: string | null; sector?: string; licenseNo?: string; contactEmail?: string; isActive: boolean; _count: Record<string, number> }>;
  const usage = (r: (typeof rows)[number]) =>
    tab.key === "department" ? t(`${r._count.infoRequests} طلب · ${r._count.users} ممثل`, `${r._count.infoRequests} requests · ${r._count.users} representatives`) : tab.key === "team" ? t(`${r._count.complaints} شكوى · ${r._count.members} باحث`, `${r._count.complaints} complaints · ${r._count.members} researchers`) : t(`${r._count.complaints} شكوى`, `${r._count.complaints} complaints`);
  return (
    <>
      <PageHeader title={t("البيانات المرجعية", "Reference data")} description={t("القوائم التي تعتمد عليها المنصة. الإيقاف يخفي العنصر من القوائم الجديدة دون حذف السجلات المرتبطة به.", "The lists the platform relies on. Deactivating hides an item from new lists without deleting the records linked to it.")} actions={<RefEditor kind={tab.key} label={one} />} />
      <Tabs base="/admin/settings" active={tab.key} tabs={TABS.map((x) => ({ key: x.key, label: t(...x.label), count: { provider: providers, category: categories, department: departments, team: teams }[x.key].length }))} />
      <Card>
        <Table>
          <THead><Th>{t("الاسم", "Name")}</Th>{tab.key === "provider" ? <><Th>{t("القطاع", "Sector")}</Th><Th>{t("الترخيص", "Licence")}</Th></> : <Th>{t("الوصف", "Description")}</Th>}<Th>{t("الاستخدام", "Usage")}</Th><Th>{t("الحالة", "Status")}</Th><Th className="w-40"><span className="sr-only">{t("إجراءات", "Actions")}</span></Th></THead>
          <tbody>
            {rows.map((r) => (
              <Tr key={r.id}>
                <Td className="font-medium text-ink-900">{refName(r, locale)}{locale === "en" ? <span className="block text-2xs font-normal text-ink-500" lang="ar" dir="rtl">{r.nameAr}</span> : r.nameEn && <span className="ltr block text-2xs font-normal text-ink-500" lang="en">{r.nameEn}</span>}{r.contactEmail && <span className="ltr block text-2xs font-normal text-ink-500">{r.contactEmail}</span>}</Td>
                {tab.key === "provider" ? <><Td className="text-ink-700">{L.sector(r.sector ?? "")}</Td><Td className="ltr num text-ink-600">{r.licenseNo}</Td></> : <Td className="max-w-[360px] text-ink-600">{(tab.key === "category" ? refDescription(r, locale) : r.description) ?? "—"}</Td>}
                <Td className="num whitespace-nowrap text-ink-500">{usage(r)}</Td>
                <Td>{r.isActive ? <Badge tone="success">{t("نشط", "Active")}</Badge> : <Badge tone="neutral">{t("موقوف", "Inactive")}</Badge>}</Td>
                <Td><div className="flex items-center gap-1"><RefEditor kind={tab.key} row={r} label={one} /><RefToggle kind={tab.key} row={r} /></div></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
