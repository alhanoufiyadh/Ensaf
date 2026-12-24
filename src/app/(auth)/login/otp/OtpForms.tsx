"use client";
import { useTranslator } from "@/components/layout/Preferences";
import { withSectorReturn } from "@/lib/complaint-sector";
import Link from "next/link";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/Form";
import { requestOtpAction, verifyOtpAction } from "@/server/actions/auth";

export function OtpRequestForm({ submitLabel, next }: { submitLabel?: string; next?: string }) {
  const translate = useTranslator();
  return (
    <ActionForm action={requestOtpAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      <TextField name="mobile" label={translate("رقم الجوال", "Mobile number")} inputMode="numeric" autoComplete="tel" required ltr placeholder="05XXXXXXXX" hint={translate("سيصلك رمز تحقق من 6 أرقام صالح لمدة 5 دقائق.", "Your six-digit code is valid for five minutes.")} />
      <SubmitButton className="w-full" size="lg" pendingText={translate("جارٍ الإرسال…", "Sending…")}>{submitLabel ?? translate("إرسال رمز التحقق", "Send verification code")}</SubmitButton>
    </ActionForm>
  );
}

export function OtpVerifyForm({ next }: { next?: string }) {
  const translate = useTranslator();
  return (
    <ActionForm action={verifyOtpAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      <TextField name="code" label={translate("رمز التحقق", "Verification code")} inputMode="numeric" autoComplete="one-time-code" maxLength={6} required ltr placeholder="••••••" className="h-12 text-center text-xl tracking-[0.5em]" />
      <SubmitButton className="w-full" size="lg" pendingText={translate("جارٍ التحقق…", "Verifying…")}>{translate("تحقق وادخل", "Verify and sign in")}</SubmitButton>
      <p className="text-center text-sm text-ink-500">
        {translate("رقم غير صحيح؟", "Wrong number?")} <Link href={withSectorReturn("/login/otp", next)} className="link">{translate("غيّر رقم الجوال", "Change mobile number")}</Link>
      </p>
    </ActionForm>
  );
}
