import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { fmtNumber } from "@/lib/format";
import type { executiveInsights, getAdminDashboard } from "@/server/services/analytics";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function ExecutiveInsights({ period, totals, insights }: {
  period: string;
  totals: Awaited<ReturnType<typeof getAdminDashboard>>;
  insights: Awaited<ReturnType<typeof executiveInsights>>;
}) {
  const { locale } = await getPreferences();
  const t = translator(locale);
  const en = locale === "en";
  const provider = totals.byProvider[0];
  const category = totals.byCategory[0];
  const busiest = insights.workload[0];
  const pct = (value: number | null) => value === null ? t("لا توجد بيانات كافية", "Not enough data") : `${fmtNumber(value * 100)}${t("٪", "%")}`;
  const prev = insights.previousVolume;
  const diff = prev === null ? null : totals.total - prev;
  const from = period === "all" ? "" : `&period=${period}`;

  return <Card className="mt-6">
    <CardHeader title={t("ملخص الإدارة", "Management summary")} description={t("تعتمد المؤشرات على الشكاوى في الفترة المحددة، باستثناء توزيع العمل والتأخر الحالي.", "Based on complaints in the selected period, except workload and current delays.")} />
    <CardBody>
      <dl className="grid gap-4 text-sm md:grid-cols-2 xl:grid-cols-3">
        <div><dt className="font-semibold">{t("التغير عن الفترة السابقة", "Change from the previous period")}</dt><dd className="mt-1 text-ink-700">
          {prev === null ? t("اختر فترة محددة للمقارنة.", "Choose a specific period to compare.") : prev === 0 ? t(`الفترة السابقة بلا شكاوى · الحالية ${totals.total}.`, `No complaints in the previous period · ${totals.total} now.`) : `${t(`${totals.total} مقابل ${prev} شكوى`, `${totals.total} vs ${prev} complaints`)} · ${diff && diff > 0 ? "+" : ""}${fmtNumber((diff ?? 0) / prev * 100, 1)}${t("٪", "%")}`}
        </dd></div>
        {category && <div><dt className="font-semibold">{t("التصنيف الأكثر ورودًا", "Most common category")}</dt><dd className="mt-1"><Link className="link" href={`/admin/complaints?tab=all&category=${category.id}${from}`}>{en ? category.labelEn ?? category.label : category.label} · {category.value}</Link></dd></div>}
        {provider && <div><dt className="font-semibold">{t("مقدم الخدمة الأكثر ورودًا", "Most complained-about provider")}</dt><dd className="mt-1"><Link className="link" href={`/admin/complaints?tab=all&provider=${provider.id}${from}`}>{en ? provider.labelEn ?? provider.label : provider.label} · {provider.value}</Link></dd></div>}
        <div><dt className="font-semibold">{t("الالتزام بمهلة الإفادة", "Responses on time")}</dt><dd className="mt-1 text-ink-700">{pct(insights.requestSla)} · {t(`${insights.requestSample} إفادة مستحقة أو مجاب عنها`, `${insights.requestSample} due or answered requests`)}</dd></div>
        <div><dt className="font-semibold">{t("قرارات تحقق تنفيذها", "Decisions verified as implemented")}</dt><dd className="mt-1 text-ink-700">{pct(insights.implementationRate)} · {t(`${insights.implementationSample} قرارًا يتطلب إجراءً`, `${insights.implementationSample} decisions requiring action`)}</dd></div>
        <div><dt className="font-semibold">{t("رضا المستفيدين", "Beneficiary satisfaction")}</dt><dd className="mt-1 text-ink-700">{insights.satisfaction === null ? t("لا توجد تقييمات", "No ratings yet") : t(`${fmtNumber(insights.satisfaction, 1)} من 5 · ${insights.satisfactionCount} تقييم`, `${fmtNumber(insights.satisfaction, 1)} out of 5 · ${insights.satisfactionCount} ratings`)}</dd></div>
        {busiest?.active > 0 && <div><dt className="font-semibold">{t("أعلى عبء عمل حالي", "Highest current workload")}</dt><dd className="mt-1"><Link href="/admin/workload" className="link">{t(busiest.name, busiest.nameEn)} · {t(`${busiest.active} شكاوى مفتوحة`, `${busiest.active} open complaints`)}</Link></dd></div>}
      </dl>
    </CardBody>
  </Card>;
}
