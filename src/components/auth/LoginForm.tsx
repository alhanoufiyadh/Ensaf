"use client";
import { useTranslator } from "@/components/layout/Preferences";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/Form";
import { loginAction } from "@/server/actions/auth";

import Link from "next/link";
import { withSectorReturn } from "@/lib/complaint-sector";
import { DemoRoles } from "@/components/auth/DemoRoles";
import type { DemoAccount } from "@/lib/demo";

export function LoginForm({ next, demo }: { next?: string; demo?: DemoAccount[] }) {
  const translate = useTranslator();
  return (
    <>
      <ActionForm action={loginAction} className="space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        <TextField name="email" label={translate("البريد الإلكتروني", "Email address")} type="email" autoComplete="email" required ltr placeholder="name@example.com" />
        <TextField name="password" label={translate("كلمة المرور", "Password")} type="password" autoComplete="current-password" required ltr />
        <SubmitButton className="w-full" size="lg" pendingText={translate("جارٍ التحقق…", "Signing in…")}>{translate("تسجيل الدخول", "Sign in")}</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm text-ink-600">{translate("ليس لديك حساب؟", "Don’t have an account?")}{" "}<Link href={withSectorReturn("/register", next)} className="link font-semibold">{translate("سجّل الآن", "Create an account")}</Link></p>
      {demo && demo.length > 0 && (
        <section aria-labelledby="demo-title" className="mt-6 border-t border-line pt-6">
          <h2 id="demo-title" className="text-sm font-semibold text-ink-900">{translate("تجربة الأدوار", "Try a role")}</h2>
          <p className="mb-3 mt-1 text-xs text-ink-500">{translate("بيئة تجريبية ببيانات وهمية. اختر دورًا للدخول به مباشرة.", "Demo environment with fictional data. Choose a role to sign in with it directly.")}</p>
          <DemoRoles accounts={demo} mode="signin" next={next} />
        </section>
      )}
    </>
  );
}
