"use client";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/Form";
import { useTranslator } from "@/components/layout/Preferences";
import { saveThresholdsAction } from "@/server/actions/admin";
import { DEFAULT_THRESHOLDS, THRESHOLD_FIELDS, type Thresholds } from "@/lib/early-warning-config";

export function ThresholdsForm({ values, locked }: { values: Thresholds; locked: boolean }) {
  const t = useTranslator();
  return (
    <ActionForm action={saveThresholdsAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {THRESHOLD_FIELDS.map((f) => (
          <TextField key={f.key} name={f.key} label={t(f.ar, f.en)} defaultValue={String(values[f.key])} inputMode="decimal" ltr disabled={locked}
            hint={t(`الافتراضي ${DEFAULT_THRESHOLDS[f.key]} · من ${f.min} إلى ${f.max}`, `Default ${DEFAULT_THRESHOLDS[f.key]} · ${f.min} to ${f.max}`)} />
        ))}
      </div>
      {locked ? <p className="text-sm text-ink-600">{t("الحساب التجريبي المشترك للقراءة فقط. أنشئ حساباً إدارياً خاصاً لتعديل الحدود.", "The shared demo account is read-only here.")}</p> : <SubmitButton>{t("حفظ الحدود", "Save thresholds")}</SubmitButton>}
    </ActionForm>
  );
}
