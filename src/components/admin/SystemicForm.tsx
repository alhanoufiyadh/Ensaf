"use client";
import { ActionForm, SubmitButton, TextareaField } from "@/components/ui/Form";
import { useTranslator } from "@/components/layout/Preferences";
import { confirmSystemicAction } from "@/server/actions/admin";

export function SystemicForm({ alertId, confirmed }: { alertId: string; confirmed: boolean }) {
  const t = useTranslator();
  return (
    <ActionForm action={confirmSystemicAction} className="mt-3 space-y-2">
      <input type="hidden" name="alertId" value={alertId} />
      <input type="hidden" name="decision" value={confirmed ? "withdraw" : "confirm"} />
      {!confirmed && <TextareaField name="note" label={t("بعد مراجعة الشكاوى: لماذا تُعد مشكلة منهجية؟", "After reviewing the complaints: why is this a systemic problem?")} rows={2} required />}
      <SubmitButton variant="secondary" size="sm" data-testid={confirmed ? "systemic-withdraw" : "systemic-confirm"}>{confirmed ? t("سحب التأكيد", "Withdraw confirmation") : t("تأكيد كمشكلة منهجية", "Confirm as systemic problem")}</SubmitButton>
    </ActionForm>
  );
}
