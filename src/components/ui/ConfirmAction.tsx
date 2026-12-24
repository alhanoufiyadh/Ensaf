"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import type { ReactNode } from "react";
import type { ActionState } from "@/lib/action";
import { Modal } from "./Modal";
import { ActionForm, SubmitButton, TextareaField } from "./Form";
import type { ButtonVariant } from "./Button";

/**
 * Confirmation dialog for irreversible actions. Optionally asks for a reason.
 * Hidden fields carry the record id.
 */
export function ConfirmAction({
  action,
  hidden,
  triggerLabel,
  triggerIcon,
  triggerVariant = "primary",
  title,
  description,
  confirmLabel,
  confirmVariant = "primary",
  reason,
  children,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  hidden: Record<string, string | number>;
  triggerLabel: string;
  triggerIcon?: ReactNode;
  triggerVariant?: ButtonVariant;
  title: string;
  description?: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  reason?: { label: string; required?: boolean; hint?: string; name?: string };
  children?: ReactNode;
}) {
  const t = useTranslator();
  return (
    <Modal triggerLabel={triggerLabel} triggerIcon={triggerIcon} triggerVariant={triggerVariant} title={title} description={description}>
      {(close) => (
        <ActionForm action={action} onSuccess={close} className="space-y-4">
          {Object.entries(hidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {children}
          {reason && <TextareaField name={reason.name ?? "reason"} label={reason.label} required={reason.required} hint={reason.hint} rows={4} />}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className="h-10 rounded-md px-4 text-sm font-medium text-ink-700 hover:bg-ink-900/5">
              {t("إلغاء", "Cancel")}
            </button>
            <SubmitButton variant={confirmVariant}>{confirmLabel}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
