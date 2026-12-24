"use client";
import { useState } from "react";
import { ActionForm, CheckboxField, SelectField, SubmitButton, TextField } from "@/components/ui/Form";
import { saveUserAction } from "@/server/actions/admin";
import { ROLES } from "@/lib/constants";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { labels, refName, personName } from "@/lib/i18n/labels";

type Opt = { id: number; nameAr: string; nameEn?: string | null };
type U = { id: number; fullName: string; email: string; mobile: string; role: string; jobTitle: string | null; isActive: boolean; teamId: number | null; departmentId: number | null; providerId: number | null; specializations: number[] };

export function UserForm({ user, teams, departments, providers, categories }: { user?: U; teams: Opt[]; departments: Opt[]; providers: Opt[]; categories: Opt[] }) {
  const t = useTranslator();
  const locale = useLocale();
  const L = labels(locale);
  const opts = (xs: Opt[]) => xs.map((x) => ({ value: x.id, label: refName(x, locale) }));
  const [role, setRole] = useState(user?.role ?? "RESEARCHER");
  return (
    <ActionForm action={saveUserAction} className="space-y-5">
      {user && <input type="hidden" name="id" value={user.id} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="fullName" label={t("الاسم الكامل", "Full name")} required defaultValue={user?.fullName} />
        <SelectField name="role" label={t("الدور", "Role")} required defaultValue={role} onChange={(e) => setRole(e.target.value)} options={ROLES.map((r) => ({ value: r, label: L.role(r) }))} />
        <TextField name="email" type="email" label={t("البريد الإلكتروني", "Email address")} required ltr defaultValue={user?.email} />
        <TextField name="mobile" label={t("رقم الجوال", "Mobile number")} required ltr inputMode="numeric" defaultValue={user?.mobile} hint="05XXXXXXXX" />
        <TextField name="jobTitle" label={t("المسمى الوظيفي", "Job title")} defaultValue={user?.jobTitle ?? undefined} />
        {role === "RESEARCHER" && <SelectField name="teamId" label={t("الفريق", "Team")} required defaultValue={user?.teamId ?? undefined} options={opts(teams)} />}
        {role === "DEPARTMENT_REP" && <SelectField name="departmentId" label={t("الإدارة", "Department")} required defaultValue={user?.departmentId ?? undefined} options={opts(departments)} />}
        {role === "PROVIDER_REP" && <SelectField name="providerId" label={t("مقدم الخدمة", "Service provider")} required defaultValue={user?.providerId ?? undefined} options={opts(providers)} />}
      </div>
      {role === "RESEARCHER" && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink-800">{t("التخصصات", "Specialisations")}</legend>
          <p className="mb-2 text-xs text-ink-500">{t("تُستخدم في ترشيح الباحث عند الإسناد.", "Used to recommend a researcher when assigning.")}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center gap-2 rounded-md border border-line-strong px-3 py-2 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                <input type="checkbox" name="specializations" value={c.id} defaultChecked={user?.specializations.includes(c.id)} className="accent-brand-700" />
                {refName(c, locale)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
        <TextField name="password" type="password" label={user ? t("كلمة مرور جديدة (اختياري)", "New password (optional)") : t("كلمة المرور المبدئية", "Initial password")} required={!user} ltr autoComplete="new-password" hint={t("8 أحرف على الأقل، تتضمن حرفاً إنجليزياً ورقماً", "At least 8 characters, including an English letter and a digit")} />
        <div className="self-end pb-2"><CheckboxField name="isActive" label={t("الحساب نشط", "Account active")} defaultChecked={user?.isActive ?? true} /></div>
      </div>
      <SubmitButton>{user ? t("حفظ التعديلات", "Save changes") : t("إنشاء الحساب", "Create account")}</SubmitButton>
    </ActionForm>
  );
}
