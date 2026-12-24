"use client";

import { useId, useState } from "react";
import { CheckCircle2, FileCheck2, FileSearch, Gavel, Hammer, Lock } from "lucide-react";
import { useTranslator } from "@/components/layout/Preferences";
import { STAGES } from "@/lib/sla";

const ICONS = { submission: FileCheck2, study: FileSearch, committee: Gavel, implementation: Hammer, closure: CheckCircle2 } as const;

/** Five clickable stages. Dates come from lib/sla (training targets + a Sunday–Thursday calendar). */
export function InteractiveJourney() {
  const t = useTranslator();
  const [open, setOpen] = useState(0);
  const baseId = useId();
  const stage = STAGES[open];
  const Icon = ICONS[stage.key];
  return (
    <div className="mt-8">
      <div role="tablist" aria-label={t("مراحل الشكوى", "Complaint stages")} className="grid gap-2 sm:grid-cols-5">
        {STAGES.map((s, i) => {
          const I = ICONS[s.key];
          return <button key={s.key} id={`${baseId}-t${i}`} role="tab" type="button" aria-selected={open === i} aria-controls={`${baseId}-p`} tabIndex={open === i ? 0 : -1}
            onClick={() => setOpen(i)}
            onKeyDown={(e) => { const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!n) return; const dir = document.dir === "rtl" ? -n : n; const k = (i + dir + STAGES.length) % STAGES.length; setOpen(k); document.getElementById(`${baseId}-t${k}`)?.focus(); }}
            className={`flex min-h-14 items-center gap-2 rounded-lg border px-3 py-2 text-start text-sm transition ${open === i ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line bg-surface hover:bg-subtle"}`}>
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-brand-200 bg-surface text-brand-700"><I className="size-4" aria-hidden /></span>
            <span><span className="num block text-2xs font-semibold text-brand-600">{i + 1}</span><span className="font-semibold">{t(...s.title)}</span></span>
          </button>;
        })}
      </div>
      <div id={`${baseId}-p`} role="tabpanel" aria-labelledby={`${baseId}-t${open}`} className="mt-3 rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center gap-2"><Icon className="size-5 text-brand-700" aria-hidden /><h3 className="text-lg font-bold">{t(...stage.title)}</h3></div>
        <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="font-medium text-ink-500">{t("الجهة المسؤولة", "Responsible party")}</dt><dd className="mt-0.5 text-ink-900">{t(...stage.owner)}</dd></div>
          <div><dt className="font-medium text-ink-500">{t("المدة المستهدفة (تدريبية)", "Target time (training)")}</dt><dd className="mt-0.5 text-ink-900"><span className="num">{stage.days}</span> {t("يوماً", stage.days === 1 ? "day" : "days")}</dd></div>
          <div className="sm:col-span-2"><dt className="font-medium text-ink-500">{t("ما يحدث في هذه المرحلة", "What happens in this stage")}</dt><dd><ul className="mt-1 list-disc space-y-1 ps-5 leading-7 text-ink-800">{stage.actions.map((a, i) => <li key={i}>{t(...a)}</li>)}</ul></dd></div>
          <div className="sm:col-span-2"><dt className="font-medium text-ink-500">{t("ثم ماذا؟", "What happens next")}</dt><dd className="mt-0.5 text-ink-900">{t(...stage.next)}</dd></div>
        </dl>
      </div>
      <p className="mt-2 flex items-start gap-2 text-xs leading-6 text-ink-500"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t("هذه أهداف تدريبية داخلية للمنصة، وتُحتسب بالأيام. ليست متطلبات نظامية سعودية رسمية.", "These are the platform's internal training targets, counted in days. They are not official Saudi regulatory requirements.")}</p>
    </div>
  );
}
