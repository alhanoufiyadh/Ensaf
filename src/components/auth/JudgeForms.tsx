"use client";
// Judges-only access: the private-code form and the pre-filled role sign-in form.
// No password is ever present here: the masked field is decorative and the server signs in with a one-time ticket.
import { useState, type ReactNode } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useTranslator } from "@/components/layout/Preferences";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/Form";
import { judgeSignInAction, judgeUnlockAction } from "@/server/actions/judge";

export function JudgeCodeForm({ back }: { back?: "login" }) {
  const t = useTranslator();
  return (
    <ActionForm action={judgeUnlockAction} className="space-y-4">
      {back && <input type="hidden" name="back" value={back} />}
      <TextField name="code" label={t("رمز دخول لجنة التحكيم", "Judging committee access code")} type="password" autoComplete="off" required ltr />
      <SubmitButton className="w-full" size="lg" pendingText={t("جارٍ التحقق…", "Verifying…")}>
        <KeyRound className="me-2 size-4" aria-hidden />{t("فتح صفحة المحكّمين", "Open the judges page")}
      </SubmitButton>
    </ActionForm>
  );
}

export function JudgeLoginForm({ email, ticket, roleLabel }: { email: string; ticket: string; roleLabel: string }) {
  const t = useTranslator();
  return (
    <ActionForm action={judgeSignInAction} className="space-y-4">
      <input type="hidden" name="ticket" value={ticket} />
      <p className="inline-flex items-center gap-1.5 rounded bg-warning-50 px-2 py-1 text-xs font-semibold text-warning-700">
        <ShieldCheck className="size-3.5" aria-hidden />{t(`جلسة محكّم · حساب تجريبي · ${roleLabel}`, `Judges session · demo account · ${roleLabel}`)}
      </p>
      <TextField name="email_display" label={t("البريد الإلكتروني", "Email address")} type="email" defaultValue={email} readOnly ltr />
      <TextField name="password_display" label={t("كلمة المرور", "Password")} type="password" defaultValue="••••••••••••" disabled hint={t("تُستكمل تلقائيًا من الخادم ولا تُعرَض.", "Completed automatically by the server and never shown.")} ltr />
      <SubmitButton className="w-full" size="lg" pendingText={t("جارٍ الدخول…", "Signing in…")}>{t("تسجيل الدخول", "Sign in")}</SubmitButton>
    </ActionForm>
  );
}

/** The collapsible wrapper keeps its open state in the browser, so it stays open when the server re-renders it after the code is accepted. */
export function JudgeDetails({ defaultOpen, children }: { defaultOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group mt-6 rounded-md border border-line bg-surface" data-testid="judge-section">
      {children}
    </details>
  );
}
