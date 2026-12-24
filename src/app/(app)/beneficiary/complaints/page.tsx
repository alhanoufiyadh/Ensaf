import type { Metadata } from "next";
import { getTranslator } from "@/lib/preferences-server";
import { FilePlus2 } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { countByTabs, listComplaints } from "@/server/services/complaints";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { FilterBar } from "@/components/ui/FilterBar";
import { LinkButton } from "@/components/ui/Button";
import { ComplaintTable } from "@/components/complaint/ComplaintTable";
import { sp1, withParams, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("شكاواي", "My complaints") };
}
const TABS: { key: string; label: [string, string]; where: Prisma.ComplaintWhereInput }[] = [
  { key: "open", label: ["المفتوحة", "Open"], where: { status: { notIn: ["CLOSED", "REJECTED"] } } },
  { key: "closed", label: ["المغلقة", "Closed"], where: { status: { in: ["CLOSED", "REJECTED"] } } },
  { key: "all", label: ["الكل", "All"], where: {} },
];

export default async function MyComplaints({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("BENEFICIARY");
  const tr = await getTranslator();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp1(sp, "tab")) ?? TABS[2];
  const [list, counts] = await Promise.all([
    listComplaints(me, sp, tab.where),
    countByTabs(me, sp, TABS),
  ]);
  const path = "/beneficiary/complaints";
  return (
    <>
      <PageHeader title={tr("شكاواي", "My complaints")} description={tr("جميع الشكاوى التي قدمتها وحالة كل منها.", "Every complaint you have submitted and its status.")} actions={<LinkButton href="/beneficiary/complaints/new" icon={<FilePlus2 className="size-4" aria-hidden />}>{tr("تقديم شكوى", "Submit a complaint")}</LinkButton>} />
      <Tabs base={withParams(path, sp, { tab: undefined, page: undefined })} active={tab.key} tabs={TABS.map((t, i) => ({ key: t.key, label: tr(t.label[0], t.label[1]), count: counts[i] }))} />
      <Card>
        <FilterBar path={path} sp={sp} keep={["tab"]} searchPlaceholder={tr("الرقم المرجعي أو الموضوع", "Reference number or subject")} />
        <ComplaintTable {...list} path={path} sp={sp} hrefBase="/beneficiary/complaints" cols={["provider", "updated"]} publicView
          empty={counts[2] === 0 ? tr("لم تقدّم أي شكوى بعد", "You have not submitted any complaints yet") : tr("لا توجد شكاوى مطابقة", "No matching complaints")}
          emptyAction={counts[2] === 0 ? <LinkButton href="/beneficiary/complaints/new">{tr("تقديم شكوى", "Submit a complaint")}</LinkButton> : undefined} />
      </Card>
    </>
  );
}
