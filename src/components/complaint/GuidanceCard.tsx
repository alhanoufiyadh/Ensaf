import { ArrowRightCircle, Gauge } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { translator } from "@/lib/preferences";
import type { Guidance } from "@/server/services/guidance";

/** Next step and SLA risk, with the factors used. Rule-based decision support, not predictive AI. */
export function GuidanceCard({ g, locale }: { g: Guidance; locale: "ar" | "en" }) {
  const t = translator(locale);
  const tone = g.risk?.level === "high" ? "danger" : g.risk?.level === "medium" ? "warning" : "success";
  const label = g.risk?.level === "high" ? t("خطر مرتفع", "High risk") : g.risk?.level === "medium" ? t("خطر متوسط", "Medium risk") : t("خطر منخفض", "Low risk");
  return (
    <section data-testid="guidance" className="rounded-lg border border-line bg-surface p-4" aria-label={t("الخطوة التالية وخطر التأخر", "Next step and delay risk")}>
      <p className="flex items-start gap-2 text-sm font-semibold text-ink-900"><ArrowRightCircle className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden /><span><span className="block text-2xs font-medium text-ink-500">{t("الخطوة التالية", "Next step")}</span><span data-testid="next-step">{t(g.next[0], g.next[1])}</span></span></p>
      {g.risk && (
        <details className="mt-3 border-t border-line pt-3">
          <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm text-ink-800"><Gauge className="size-4 text-ink-500" aria-hidden />{t("خطر التأخر عن المهلة", "Risk of missing the deadline")}<Badge tone={tone} dot={false}>{label}</Badge></summary>
          <p className="mt-2 text-xs text-ink-600">{t(g.risk.about[0], g.risk.about[1])}</p>
          <ul className="mt-1 list-disc space-y-1 ps-5 text-xs leading-5 text-ink-700">{g.risk.factors.map((f, i) => <li key={i}>{t(f[0], f[1])}</li>)}</ul>
          <p className="mt-2 text-2xs text-ink-500">{t("تقدير مبني على قواعد بسيطة من السجلات، وليس نموذج ذكاء اصطناعي تنبؤياً.", "A simple rule-based estimate from the records, not a predictive AI model.")}{g.risk.limited ? ` ${t("السجل السابق محدود، لذا الثقة أقل.", "Past history is limited, so confidence is lower.")}` : ""}</p>
        </details>
      )}
    </section>
  );
}
