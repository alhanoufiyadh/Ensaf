import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { countByTabs, listComplaints } from "@/server/services/complaints";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { FilterBar } from "@/components/ui/FilterBar";
import { ComplaintTable } from "@/components/complaint/ComplaintTable";
import { sp1, withParams, type SP } from "@/lib/url";
import type { Prisma } from "@prisma/client";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الشكاوى المسندة", "Assigned complaints") };
}
const TABS: { key: string; label: [string, string]; where: Prisma.ComplaintWhereInput }[] = [
  { key: "open", label: ["المفتوحة", "Open"], where: { status: { notIn: ["CLOSED", "REJECTED"] } } },
  { key: "study", label: ["قيد الدراسة", "Under study"], where: { status: { in: ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"] } } },
  { key: "committee", label: ["لدى اللجنة", "With the committee"], where: { status: "COMMITTEE_REVIEW" } },
  { key: "followup", label: ["متابعة التنفيذ", "Implementation follow-up"], where: { status: { in: ["DECISION_ISSUED", "PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED"] } } },
  { key: "done", label: ["مغلقة", "Closed"], where: { status: "CLOSED" } },
  { key: "all", label: ["الكل", "All"], where: {} },
];

export default async function ResearcherComplaints({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("RESEARCHER");
  const t = translator((await getPreferences()).locale);
  const sp = await searchParams;
  const tab = TABS.find((x) => x.key === sp1(sp, "tab")) ?? TABS[1];
  const [list, counts] = await Promise.all([
    listComplaints(me, sp, tab.where),
    countByTabs(me, sp, TABS),
  ]);
  const path = "/researcher/complaints";
  return (
    <>
      <PageHeader title={t("الشكاوى المسندة", "Assigned complaints")} description={t("جميع الشكاوى المسندة إليك في جميع المراحل.", "All complaints assigned to you, at every stage.")} />
      <Tabs base={withParams(path, sp, { tab: undefined, page: undefined })} active={tab.key} tabs={TABS.map((x, i) => ({ key: x.key, label: t(...x.label), count: counts[i] }))} />
      <Card>
        <FilterBar path={path} sp={sp} keep={["tab"]} searchPlaceholder={t("الرقم المرجعي، الموضوع، اسم المستفيد", "Reference, subject, beneficiary name")} filters={[{ type: "select", name: "overdue", label: t("التأخر", "Delay"), options: [{ value: "1", label: t("المتأخرة فقط", "Overdue only") }] }]} />
        <ComplaintTable {...list} path={path} sp={sp} hrefBase="/researcher/complaints" cols={["provider", "category", "beneficiary", "updated"]} />
      </Card>
    </>
  );
}
