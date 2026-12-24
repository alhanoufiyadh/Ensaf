import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, ShieldCheck } from "lucide-react";
import { requireRole } from "@/server/auth/guards";
import { earlyWarnings, getThresholds } from "@/server/services/early-warning";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { ThresholdsForm } from "@/components/admin/ThresholdsForm";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { isSharedDemoAccount } from "@/lib/demo";
import { db } from "@/lib/db";
import { PATTERN_ALERT, SYSTEMIC_KEY, parseConfirmed } from "@/lib/systemic";
import { SystemicForm } from "@/components/admin/SystemicForm";
import { fmtDate } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("مركز الإنذار المبكر", "Early Warning Center") };
}

export default async function EarlyWarning() {
  const me = await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const th = await getThresholds();
  const alerts = await earlyWarnings(th);
  const confirmed = parseConfirmed((await db.appSetting.findUnique({ where: { key: SYSTEMIC_KEY } }))?.value);
  const tone = { high: "danger", medium: "warning", low: "info" } as const;
  const label = { high: t("عالية", "High"), medium: t("متوسطة", "Medium"), low: t("منخفضة", "Low") };
  return (
    <>
      <PageHeader title={t("مركز الإنذار المبكر", "Early Warning Center")} description={t("تنبيهات محسوبة الآن من سجلات قاعدة البيانات وفق حدود قابلة للتعديل. لا توجد توقعات: كل تنبيه يشرح سبب ظهوره ويفتح الشكاوى المعنية.", "Alerts computed right now from database records using configurable thresholds. There are no predictions: each alert explains why it appears and opens the relevant complaints.")} />
      {alerts.length === 0 ? <Card><EmptyState title={t("لا توجد تنبيهات حالياً", "No alerts right now")} description={t("لا يتجاوز أي مؤشر الحدود الحالية.", "No indicator exceeds the current thresholds.")} icon={<ShieldCheck className="size-6" aria-hidden />} /></Card> : (
        <ul className="space-y-3" aria-label={t("التنبيهات", "Alerts")}>
          {alerts.map((a) => (
            <li key={a.id}>
              <Link href={a.href} className="group block rounded-lg border border-line bg-surface p-4 transition hover:border-brand-400 hover:shadow-card focus-visible:outline-2">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle className="size-4 text-ink-500" aria-hidden />
                  <h2 className="font-semibold text-ink-900">{t(...a.title)}</h2>
                  <Badge tone={tone[a.severity]}>{t("الخطورة:", "Severity:")} {label[a.severity]}</Badge>
                  <ArrowUpRight className="ms-auto size-4 text-ink-400 group-hover:text-brand-700 rtl:-scale-x-100" aria-hidden />
                </div>
                <dl className="mt-2 grid gap-1 text-sm leading-7 text-ink-700 sm:grid-cols-[8rem_1fr]">
                  <dt className="font-medium text-ink-500">{t("سبب التنبيه", "Why")}</dt><dd>{t(...a.why)}</dd>
                  <dt className="font-medium text-ink-500">{t("الإجراء المقترح", "Suggested action")}</dt><dd>{t(...a.action)}</dd>
                </dl>
              </Link>
              {PATTERN_ALERT.test(a.id) && (
                <div className="mt-2 rounded-md border border-line bg-subtle px-4 py-3 text-sm" data-testid={`pattern-${a.id}`}>
                  {confirmed[a.id] ? (
                    <p><Badge tone="danger" dot={false}>{t("مشكلة منهجية مؤكَّدة", "Confirmed systemic problem")}</Badge> <span className="text-ink-600">{confirmed[a.id].by} · <span className="num">{fmtDate(new Date(confirmed[a.id].at), locale)}</span> · {confirmed[a.id].note}</span></p>
                  ) : (
                    <p><Badge tone="neutral" dot={false}>{t("نمط مرصود تلقائياً", "Pattern detected automatically")}</Badge> <span className="text-ink-600">{t(`${a.count} شكوى في هذا النمط. لم تُراجع بعد، فقد يكون تزامناً عابراً: افتح الشكاوى المتأثرة ثم قرّر.`, `${a.count} complaint(s) in this pattern. Not reviewed yet, so it may be coincidence: open the affected complaints, then decide.`)}</span></p>
                  )}
                  <SystemicForm alertId={a.id} confirmed={!!confirmed[a.id]} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Card className="mt-8">
        <CardBody>
          <h2 className="text-lg font-semibold">{t("الحدود القابلة للتعديل", "Configurable thresholds")}</h2>
          <p className="mb-4 mt-1 text-sm text-ink-600">{t("القيم الافتراضية افتراضات تدريبية. التعديل يُسجَّل في سجل التدقيق.", "Defaults are training assumptions. Changes are written to the audit log.")}</p>
          <ThresholdsForm values={th} locked={isSharedDemoAccount(me.email)} />
        </CardBody>
      </Card>
    </>
  );
}
