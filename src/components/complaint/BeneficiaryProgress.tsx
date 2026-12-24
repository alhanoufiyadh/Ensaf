import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { beneficiaryStage } from "@/lib/beneficiary-progress";
import { fmtDate } from "@/lib/format";
import type { Status } from "@/server/workflow/transitions";

/** One plain sentence per status: what is happening and what comes next. */
export const NEXT_STEP: Record<Status, [string, string]> = {
  SUBMITTED: ["استلمنا شكواك.", "We received your complaint."],
  UNDER_REVIEW: ["نعمل حاليًا على مراجعة بيانات شكواك ومرفقاتها.", "We’re reviewing your complaint and its supporting documents."],
  ASSIGNED: ["أُحيلت شكواك إلى المختص لدراستها.", "Your complaint has been assigned to a specialist."],
  UNDER_INVESTIGATION: ["نعمل على دراسة شكواك.", "We’re investigating your complaint."],
  AWAITING_CLARIFICATION: ["ننتظر المعلومات اللازمة لاستكمال الدراسة.", "We’re waiting for information to complete our review."],
  COMMITTEE_REVIEW: ["اكتملت الدراسة وتراجع اللجنة نتائجها.", "The investigation is complete and the committee is reviewing the findings."],
  DECISION_ISSUED: ["صدر القرار، ويمكنك الاطلاع عليه أدناه.", "The decision is available below."],
  PENDING_IMPLEMENTATION: ["نعمل على متابعة تنفيذ القرار مع مقدم الخدمة.", "We’re following up with the provider on implementation."],
  IMPLEMENTATION_REPORTED: ["أبلغنا مقدم الخدمة بالتنفيذ ونراجع ما يثبته.", "The provider reported implementation, and we’re reviewing its evidence."],
  RESOLVED: ["تحققنا من تنفيذ القرار. سنغلق الشكوى بعد استكمال الإجراءات.", "We verified implementation and will close the complaint after final processing."],
  CLOSED: ["تم إغلاق الشكوى بعد اكتمال المعالجة.", "Your complaint has been resolved and closed."],
  REJECTED: ["تعذّر قبول الشكوى. تجد السبب أدناه.", "We couldn’t accept your complaint. The reason is shown below."],
};

export async function BeneficiaryProgress({ status, submittedAt, history, deadline }: {
  status: Status;
  submittedAt: Date;
  history: { toStatus: string; createdAt: Date; isPublic: boolean }[];
  deadline?: Date | null;
}) {
  const { locale } = await getPreferences();
  const t = translator(locale);
  const stages = [
    t("تقديم الشكوى", "Complaint submitted"),
    t("دراسة الشكوى", "Under review"),
    t("القرار والتنفيذ", "Decision and implementation"),
    t("إغلاق الشكوى", "Complaint closed"),
  ];
  const current = beneficiaryStage[status];
  const closed = status === "CLOSED";
  const rejected = status === "REJECTED";
  const dates = stages.map((_, index) => index === 0 ? submittedAt : history.find((entry) => entry.isPublic && beneficiaryStage[entry.toStatus as Status] === index)?.createdAt);

  return (
    <section aria-label={t("متابعة الشكوى", "Complaint progress")} className="mb-6 rounded-lg bg-surface px-3 py-5 sm:px-6">
      <ol className="grid grid-cols-4">
        {stages.map((label, index) => {
          const complete = closed || index < current;
          const active = !closed && index === current;
          const stopped = active && rejected;
          const date = dates[index];
          return <li key={label} aria-current={active || (closed && index === 3) ? "step" : undefined} className="relative flex min-w-0 flex-col items-center px-1 text-center">
            {index > 0 && <span aria-hidden className={cn("absolute end-1/2 top-4 h-px w-full", complete || active ? "bg-brand-500" : "bg-line-strong")} />}
            <span className={cn("relative grid size-8 place-items-center rounded-full text-xs font-semibold ring-4 ring-surface motion-safe:transition-colors",
              complete ? "bg-brand-700 text-white" : stopped ? "bg-danger-50 text-danger-700" : active ? "border-2 border-brand-500 bg-brand-50 text-brand-800" : "border border-line bg-subtle text-ink-500")}>
              {complete ? <Check className="size-4" aria-hidden /> : stopped ? <X className="size-4" aria-hidden /> : <span className="num">{index + 1}</span>}
            </span>
            <span className={cn("mt-2 text-xs leading-snug sm:text-sm", active ? "font-bold text-brand-800" : complete ? "font-medium text-ink-900" : "text-ink-600")}>{label}</span>
            {date && (complete || active) && <time dateTime={date.toISOString()} className="mt-1 text-2xs text-ink-600">{fmtDate(date, locale)}</time>}
          </li>;
        })}
      </ol>
      <p className="mt-5 border-t border-line pt-3 text-sm font-medium text-ink-800">{t(...NEXT_STEP[status])}</p>
      {status === "PENDING_IMPLEMENTATION" && deadline && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-600"><span>{t("مهلة التنفيذ", "Implementation deadline")} · {fmtDate(deadline, locale)}</span><DeadlineBadge dueDate={deadline} /></div>}
    </section>
  );
}
