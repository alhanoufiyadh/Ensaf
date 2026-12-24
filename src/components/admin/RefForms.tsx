"use client";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { saveReferenceAction, toggleReferenceAction } from "@/server/actions/admin";
import { SECTORS } from "@/lib/constants";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { labels } from "@/lib/i18n/labels";

export type RefKind = "provider" | "category" | "department" | "team";
type Row = { id: number; nameAr: string; nameEn?: string | null; description?: string | null; descriptionEn?: string | null; sector?: string; licenseNo?: string; contactEmail?: string; isActive: boolean };

export function RefEditor({ kind, row, label }: { kind: RefKind; row?: Row; label: string }) {
  const t = useTranslator();
  const L = labels(useLocale());
  return (
    <Modal triggerLabel={row ? t("تعديل", "Edit") : t(`إضافة ${label}`, `Add ${label}`)} triggerVariant={row ? "ghost" : "primary"} triggerSize="sm" title={row ? t(`تعديل ${label}`, `Edit ${label}`) : t(`إضافة ${label}`, `Add ${label}`)}>
      {(close) => (
        <ActionForm action={saveReferenceAction} onSuccess={close} className="space-y-4">
          <input type="hidden" name="kind" value={kind} />
          {row && <input type="hidden" name="id" value={row.id} />}
          <TextField name="nameAr" label={t("الاسم بالعربية", "Arabic name")} required defaultValue={row?.nameAr} />
          <TextField name="nameEn" label={t("الاسم بالإنجليزية", "English name")} ltr defaultValue={row?.nameEn ?? undefined} hint={t("يظهر عند اختيار اللغة الإنجليزية. يُستخدم الاسم العربي إن تُرك فارغاً.", "Shown when the interface is in English. The Arabic name is used if left blank.")} />
          {kind === "provider" ? (
            <>
              <SelectField name="sector" label={t("القطاع", "Sector")} required defaultValue={row?.sector} options={SECTORS.map((s) => ({ value: s, label: L.sector(s) }))} />
              <TextField name="licenseNo" label={t("رقم الترخيص", "Licence number")} required ltr defaultValue={row?.licenseNo} />
              <TextField name="contactEmail" type="email" label={t("بريد التواصل الرسمي", "Official contact email")} required ltr defaultValue={row?.contactEmail} />
            </>
          ) : (
            <>
              <TextField name="description" label={t("الوصف بالعربية", "Arabic description")} defaultValue={row?.description ?? undefined} />
              {kind === "category" && <TextField name="descriptionEn" label={t("الوصف بالإنجليزية", "English description")} ltr defaultValue={row?.descriptionEn ?? undefined} />}
            </>
          )}
          <div className="flex justify-end border-t border-line pt-4"><SubmitButton>{t("حفظ", "Save")}</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function RefToggle({ kind, row }: { kind: RefKind; row: Row }) {
  const t = useTranslator();
  return (
    <ActionForm action={toggleReferenceAction}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={row.id} />
      <SubmitButton variant="ghost" size="sm" pendingText="…">{row.isActive ? t("إيقاف", "Deactivate") : t("تفعيل", "Activate")}</SubmitButton>
    </ActionForm>
  );
}
