"use client";
import { Honeypot } from "@/components/ui/Honeypot";
import { useTranslator } from "@/components/layout/Preferences";
import { useState } from "react";
import { ActionForm, CheckboxField, SelectField, SubmitButton, TextField } from "@/components/ui/Form";
import { registerAction } from "@/server/actions/auth";
import { IDENTITY_LABELS, IDENTITY_TYPES, type IdentityType } from "@/lib/constants";
import { IDENTITY_EN } from "@/lib/i18n/labels";


export function RegisterForm({ next }: { next?: string }) {
  const translate = useTranslator();
  const ID_HINT: Record<IdentityType, string> = {
    NATIONAL_ID: translate("10 أرقام تبدأ بالرقم 1", "10 digits starting with 1"),
    IQAMA: translate("10 أرقام تبدأ بالرقم 2", "10 digits starting with 2"),
    PASSPORT: translate("من 6 إلى 12 حرفاً أو رقماً إنجليزياً", "6 to 12 English letters or digits"),
  };

  const [idType, setIdType] = useState<IdentityType | "">("");
  return (
    <ActionForm action={registerAction} className="space-y-4">
      <Honeypot />
      <p role="note" className="rounded-md bg-warning-50 px-3 py-2 text-sm leading-relaxed text-warning-700">
        {translate("منصة تدريبية لجهة افتراضية. استخدم بيانات وهمية فقط؛ لا تُدخل هويتك أو جوالك أو بريدك الحقيقي.", "A training platform for a fictional authority. Use made-up details only; don't enter your real ID, mobile number or email.")}
      </p>
      {next && <input type="hidden" name="next" value={next} />}
      <TextField name="fullName" label={translate("الاسم الكامل", "Full name")} autoComplete="name" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField placeholder={translate("اختر…", "Select…")} name="identityType" label={translate("نوع الهوية", "ID type")} required options={IDENTITY_TYPES.map((t) => ({ value: t, label: translate(IDENTITY_LABELS[t], IDENTITY_EN[t]) }))} onChange={(e) => setIdType(e.target.value as IdentityType)} />
        {/* Disabled until an ID type is chosen, so the form never asks for a number it cannot check yet. */}
        <TextField name="identityNumber" label={translate("رقم الهوية", "ID number")} required ltr disabled={!idType} hint={idType ? ID_HINT[idType] : translate("اختر نوع الهوية أولاً", "Select an ID type first")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="mobile" label={translate("رقم الجوال", "Mobile number")} inputMode="tel" autoComplete="tel" placeholder="05XXXXXXXX" required ltr />
        <TextField name="email" label={translate("البريد الإلكتروني", "Email address")} type="email" autoComplete="email" required ltr />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="password" label={translate("كلمة المرور", "Password")} type="password" autoComplete="new-password" required ltr hint={translate("8 أحرف على الأقل، تتضمن حروفاً إنجليزية وأرقاماً", "At least 8 characters with English letters and numbers")} />
        <TextField name="confirmPassword" label={translate("تأكيد كلمة المرور", "Confirm password")} type="password" autoComplete="new-password" required ltr />
      </div>
      <CheckboxField name="terms" required label={translate("أقر بصحة البيانات المدخلة، وبأنها تخصني، وأوافق على استخدامها لأغراض معالجة الشكاوى.", "I confirm that these details are accurate and belong to me, and I consent to their use for complaint handling.")} />
      <SubmitButton className="w-full" size="lg" pendingText={translate("جارٍ إنشاء الحساب…", "Creating account…")}>{translate("إنشاء الحساب", "Create account")}</SubmitButton>
    </ActionForm>
  );
}
