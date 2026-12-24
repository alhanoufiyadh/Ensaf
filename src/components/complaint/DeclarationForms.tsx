"use client";
import { ActionForm, SubmitButton, TextareaField } from "@/components/ui/Form";
import { useTranslator } from "@/components/layout/Preferences";
import { declareConflictAction } from "@/server/actions/committee";

/** Conflict-of-interest declaration: "no conflict" or a recusal with a written reason (training rule). */
export function DeclarationForms({ complaintId, canClear = true }: { complaintId: number; canClear?: boolean }) {
  const t = useTranslator();
  return (
    <div className="space-y-5">
      {canClear && (
        <ActionForm action={declareConflictAction} className="space-y-3">
          <input type="hidden" name="complaintId" value={complaintId} />
          <input type="hidden" name="status" value="CLEAR" />
          <p className="text-sm leading-6 text-ink-700">{t("أقرّ بأنه لا تربطني بمقدّم الشكوى أو بمقدّم الخدمة أو بالباحث علاقة أو مصلحة شخصية أو مالية قد تؤثر على حيادي في هذه الشكوى.", "I declare that I have no personal or financial relationship or interest with the complainant, the service provider or the researcher that could affect my impartiality on this complaint.")}</p>
          <SubmitButton data-testid="declare-clear">{t("أقرّ بعدم وجود تعارض مصالح", "I declare no conflict of interest")}</SubmitButton>
        </ActionForm>
      )}
      <ActionForm action={declareConflictAction} className="space-y-3 border-t border-line pt-4">
        <input type="hidden" name="complaintId" value={complaintId} />
        <input type="hidden" name="status" value="RECUSED" />
        <TextareaField name="note" label={t("أو التنحي عن هذه الشكوى (اكتب السبب)", "Or recuse yourself from this complaint (write the reason)")} rows={2} required />
        <SubmitButton variant="secondary" data-testid="declare-recuse">{t("أتنحّى عن هذه الشكوى", "Recuse myself")}</SubmitButton>
        <p className="text-2xs text-ink-500">{t("التنحي نهائي: لا تُعرض عليك التفاصيل ولا تصوّت ولا تُصدر القرار، ويُحذف صوتك إن وُجد.", "Recusal is final: you will not see the details, vote or issue the decision, and any vote you cast is removed.")}</p>
      </ActionForm>
    </div>
  );
}
