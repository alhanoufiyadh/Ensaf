import { History } from "lucide-react";
import { Section } from "@/components/complaint/Panels";
import { fmtDateTime } from "@/lib/format";
import { labels, personName } from "@/lib/i18n/labels";
import { translator } from "@/lib/preferences";
import type { TimelineEntry } from "@/server/services/decision-timeline";

/** Concise accountability timeline, reusing the audit records. */
export function DecisionTimeline({ entries, locale }: { entries: TimelineEntry[]; locale: "ar" | "en" }) {
  const t = translator(locale);
  const L = labels(locale);
  if (entries.length === 0) return null;
  const action = (a: string) => L.audit(a);
  const detail = (d: string | null) => (!d ? "" : ["UPHELD", "PARTIALLY_UPHELD", "DISMISSED"].includes(d) ? L.outcome(d) : d === "RECUSED" ? t("متنحٍّ", "Recused") : d === "CLEAR" ? t("لا تعارض", "No conflict") : d);
  return (
    <Section title={t("سجل المساءلة", "Accountability timeline")} description={t("من فعل ماذا ومتى ولماذا، من سجل التدقيق.", "Who did what, when and why, from the audit records.")}>
      <ol data-testid="decision-timeline" className="space-y-3 text-sm">
        {entries.map((e) => (
          <li key={e.id} className="flex gap-3">
            <History className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden />
            <div className="min-w-0">
              <p className="font-medium text-ink-900">{action(e.action)}{e.detail ? <span className="font-normal text-ink-600"> · {detail(e.detail)}</span> : null}</p>
              <p className="text-2xs text-ink-500">{e.actor ? personName(e.actor, locale) : t("النظام", "System")} · <span className="num">{fmtDateTime(e.at, locale)}</span></p>
              {e.reason && <p dir="auto" className="mt-0.5 text-xs leading-5 text-ink-700">{e.reason}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
