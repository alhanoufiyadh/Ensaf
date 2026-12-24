"use client";

import { ActionForm, SubmitButton, TextareaField } from "@/components/ui/Form";
import { useTranslator } from "@/components/layout/Preferences";
import { submitSatisfaction } from "@/server/actions/beneficiary-tools";

export function SatisfactionForm({ complaintId }: { complaintId: number }) {
  const t = useTranslator();
  return <ActionForm action={submitSatisfaction} className="space-y-3">
    <input type="hidden" name="complaintId" value={complaintId} />
    <fieldset>
      <legend className="mb-2 text-sm">{t("كيف تقيّم تجربتك؟ اختر من 1 إلى 5.", "How was your experience? Rate it from 1 to 5.")}</legend>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5].map((rating) => <label key={rating} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line px-2 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
          <input type="radio" name="rating" value={rating} required className="accent-brand-700" />{rating}
        </label>)}
      </div>
    </fieldset>
    <TextareaField name="feedback" label={t("ملاحظاتك (اختياري)", "Comments (optional)")} maxLength={1000} rows={3} />
    <SubmitButton>{t("إرسال التقييم", "Submit feedback")}</SubmitButton>
  </ActionForm>;
}
