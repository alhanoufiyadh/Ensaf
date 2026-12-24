import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/server/auth/guards";
import { researcherWorkload } from "@/server/services/analytics";
import { RECOMMENDATION_RULE, RECOMMENDATION_RULE_EN } from "@/server/services/recommend";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Table, THead, Th, Tr, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { BarList } from "@/components/charts/BarList";
import { fmtNumber, fmtDays } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("توزيع العمل", "Workload") };
}

export default async function Workload() {
  await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const en = locale === "en";
  const rows = (await researcherWorkload()).map((r) => (en ? { ...r, name: r.nameEn, team: r.teamEn, specializations: r.specializationsEn } : r));
  const avg = rows.length ? rows.reduce((s, r) => s + r.active, 0) / rows.length : 0;
  const teams = [...new Set(rows.map((r) => r.team))];
  return (
    <>
      <PageHeader title={t("توزيع العمل", "Workload")} description={t(`عبء العمل الحالي لكل باحث. متوسط الشكاوى النشطة: ${fmtNumber(avg, 1)} لكل باحث.`, `Current workload per researcher. Average active complaints: ${fmtNumber(avg, 1)} per researcher.`)} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title={t("الباحثون", "Researchers")} />
          <Table>
            <THead><Th>{t("الباحث", "Researcher")}</Th><Th>{t("الفريق", "Team")}</Th><Th>{t("التخصصات", "Specialisations")}</Th><Th className="text-center">{t("نشطة", "Active")}</Th><Th className="text-center">{t("قيد الدراسة", "Under study")}</Th><Th className="text-center">{t("طلبات متأخرة", "Overdue requests")}</Th><Th className="text-center">{t("أقدم شكوى", "Oldest complaint")}</Th><Th className="text-center">{t("مغلقة", "Closed")}</Th></THead>
            <tbody>
              {rows.map((r) => (
                <Tr key={r.id}>
                  <Td className="whitespace-nowrap"><Link href={`/admin/complaints?tab=all&researcher=${r.id}`} className="font-medium text-ink-900 hover:text-brand-700">{r.name}</Link></Td>
                  <Td className="whitespace-nowrap text-ink-600">{r.team}</Td>
                  <Td><div className="flex flex-wrap gap-1">{r.specializations.map((s) => <Badge key={s} tone="neutral" dot={false}>{s}</Badge>)}</div></Td>
                  <Td className={`num text-center font-semibold ${r.active > avg * 1.3 ? "text-danger-600" : "text-ink-900"}`}>{r.active}</Td>
                  <Td className="num text-center text-ink-700">{r.investigating}</Td>
                  <Td className={`num text-center ${r.overdueRequests ? "font-semibold text-danger-600" : "text-ink-500"}`}>{r.overdueRequests}</Td>
                  <Td className="num text-center text-ink-600">{r.oldestDays === null ? "—" : fmtDays(r.oldestDays, locale)}</Td>
                  <Td className="num text-center text-ink-500">{r.closed}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <p className="border-t border-line px-5 py-3 text-2xs text-ink-500">{t("باللون الأحمر: عبء يزيد على 130٪ من المتوسط، أو وجود طلبات إفادة متأخرة.", "In red: a workload above 130% of the average, or overdue response requests.")}</p>
        </Card>
        <div className="space-y-6">
          {teams.map((team) => (
            <Card key={team}>
              <CardHeader title={team} description={t("الشكاوى النشطة لكل باحث", "Active complaints per researcher")} />
              <CardBody><BarList data={rows.filter((r) => r.team === team).map((r) => ({ label: r.name, value: r.active }))} /></CardBody>
            </Card>
          ))}
          <Card>
            <CardHeader title={t("قاعدة ترشيح الإسناد", "Assignment recommendation rule")} />
            <CardBody className="text-sm leading-relaxed text-ink-600">
              <p className="text-xs font-semibold text-ink-800">{t("النقاط =", "Score =")} {t(RECOMMENDATION_RULE, RECOMMENDATION_RULE_EN)}</p>
              <p className="mt-2">{t("يُرشَّح الباحث صاحب أعلى نقاط، وعند التساوي الأقل عبئاً. الترشيح استرشادي، والقرار لمدير الشكاوى، ويُسجَّل في سجل الإسناد ما إذا اتُّبع الترشيح.", "The researcher with the highest score is recommended; on a tie, the one with the lighter load. The recommendation is guidance only: the complaints manager decides, and the assignment history records whether it was followed.")}</p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
