import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtDate, dueText } from "@/lib/format";
import { JOURNEY_STAGES, STATUS_META, type Status } from "@/server/workflow/transitions";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels } from "@/lib/i18n/labels";

type H = { toStatus: string; createdAt: Date };

/** What happens next, in plain Arabic, per status (beneficiary-facing). */
const NEXT_STEP: Partial<Record<Status, [string, string]>> = {
  SUBMITTED: ["سيراجع فريق الشكاوى بياناتك خلال يومي عمل.", "The complaints team will review the details within two working days."],
  UNDER_REVIEW: ["بعد اكتمال الفرز تُحال الشكوى إلى باحث مختص.", "Once screening is complete, the complaint is assigned to a specialist."],
  ASSIGNED: ["يدرس الباحث الشكوى ويطلب إفادة مقدم الخدمة عند الحاجة.", "The specialist studies the complaint and asks the provider for a response if needed."],
  UNDER_INVESTIGATION: ["بعد اكتمال الدراسة تُرفع النتائج والتوصية إلى اللجنة.", "When the study is complete, the findings and recommendation go to the committee."],
  AWAITING_CLARIFICATION: ["بعد اكتمال الدراسة تُرفع النتائج والتوصية إلى اللجنة.", "When the study is complete, the findings and recommendation go to the committee."],
  COMMITTEE_REVIEW: ["تصدر اللجنة قرارها المسبّب وتُبلغ به.", "The committee issues a reasoned decision and notifies the parties."],
  DECISION_ISSUED: ["تُحال القرارات التي تتطلب إجراءً إلى مقدم الخدمة للتنفيذ.", "Decisions that require action are sent to the provider for implementation."],
  PENDING_IMPLEMENTATION: ["ينفذ مقدم الخدمة القرار ويقدّم ما يثبت ذلك، ثم نتحقق منه.", "The provider implements the decision and submits evidence, which we then verify."],
  IMPLEMENTATION_REPORTED: ["يتحقق الباحث من أدلة التنفيذ المقدمة.", "The specialist verifies the implementation evidence."],
  RESOLVED: ["تُغلق الشكوى بعد التحقق من التنفيذ.", "The complaint is closed after implementation is verified."],
};

/**
 * Visual complaint journey: completed / current / pending stages with dates.
 * Dates come from the status history; nothing is estimated.
 */
export async function Journey({ status, history, submittedAt, implementationDueDate, publicView }: { status: string; history: H[]; submittedAt: Date; implementationDueDate?: Date | null; publicView?: boolean }) {
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const meta = STATUS_META[status as Status];
  const rejected = status === "REJECTED";
  const current = meta?.stage ?? 1;
  const reached = (stage: number) => {
    const hit = history.filter((h) => STATUS_META[h.toStatus as Status]?.stage === stage);
    return hit.length ? hit[0].createdAt : stage === 1 ? submittedAt : null;
  };
  const stages = rejected ? JOURNEY_STAGES.filter((s) => s.stage === 1 || s.stage === 6) : JOURNEY_STAGES;
  const done = status === "CLOSED" || rejected;
  const due = status === "PENDING_IMPLEMENTATION" && implementationDueDate ? dueText(implementationDueDate, new Date(), locale) : null;
  return (
    <div>
      <ol className="flex items-start" aria-label={t("مراحل الشكوى", "Complaint stages")}>
        {stages.map((s, i) => {
          const isDone = done || s.stage < current;
          const isCurrent = !done && s.stage === current;
          const date = reached(s.stage);
          const label = rejected && s.stage === 6 ? t("رُفضت", "Rejected") : L.stage(s.stage);
          return (
            <li key={s.stage} className="relative min-w-0 flex-1 flex flex-col items-center text-center" aria-current={isCurrent ? "step" : undefined}>
              {i > 0 && <span aria-hidden className={cn("absolute end-1/2 top-3.5 h-0.5 w-full", isDone || isCurrent ? (rejected ? "bg-danger-600" : "bg-brand-600") : "bg-line-strong")} />}
              <span
                className={cn(
                  "relative z-[1] grid size-7 place-items-center rounded-full text-xs font-bold ring-4 ring-surface",
                  isDone ? (rejected && s.stage === 6 ? "bg-danger-600 text-white" : "bg-brand-700 text-white") : isCurrent ? "border-2 border-brand-700 bg-surface text-brand-700" : "border border-line-strong bg-surface text-ink-400",
                )}
              >
                {isDone ? <Check className="size-4" strokeWidth={2.5} /> : <span className="num">{i + 1}</span>}
              </span>
              <span className={cn("mt-2 max-w-full px-0.5 text-2xs leading-tight [overflow-wrap:anywhere] sm:px-1 sm:text-xs", isCurrent ? "font-semibold text-brand-800" : isDone ? "font-medium text-ink-800" : "text-ink-400")}>{label}</span>
              <span className="num mt-0.5 hidden text-2xs text-ink-400 sm:block">{date && (isDone || isCurrent) ? fmtDate(date, locale) : "\u00a0"}</span>
            </li>
          );
        })}
      </ol>
      {meta && (
        <div className={cn("mt-5 rounded-md border px-4 py-3 text-sm", rejected ? "border-danger-600/20 bg-danger-50" : "border-brand-200 bg-brand-50/60")}>
          <p className="font-semibold text-ink-900">
            {t("الحالة الحالية:", "Current status:")} {publicView ? L.publicStatus(status) : L.status(status)}
            {due && <span className={cn("ms-2 text-xs font-medium", due.overdue ? "text-danger-600" : "text-ink-600")}>({t("مهلة التنفيذ:", "Implementation deadline:")} {fmtDate(implementationDueDate, locale)} — {due.text})</span>}
          </p>
          <p className="mt-1 leading-relaxed text-ink-700">{L.publicHint(status)}</p>
          {!done && NEXT_STEP[status as Status] && <p className="mt-1.5 text-xs text-ink-500">{t("الخطوة التالية:", "Next step:")} {t(...NEXT_STEP[status as Status]!)}</p>}
        </div>
      )}
    </div>
  );
}
