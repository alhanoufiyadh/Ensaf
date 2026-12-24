import { getTranslator } from "@/lib/preferences-server";
import type { Metadata } from "next";
import { AuthMethodTabs } from "../AuthTabs";
import { LoginForm } from "@/components/auth/LoginForm";
import { DEMO_ACCOUNTS, isDemo } from "@/lib/demo";
import { currentJudgePass, makeTicket } from "@/server/auth/judge";
import { JudgeLoginForm } from "@/components/auth/JudgeForms";
import { JudgeLoginSection } from "@/components/auth/JudgeLoginSection";
import { ROLE_LABELS } from "@/lib/constants";
import { ROLE_EN } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslator();
  return { title: translate("تسجيل الدخول", "Sign in") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; judge?: string; judges?: string }> }) {
  const translate = await getTranslator();
  const { next, judge, judges } = await searchParams;
  const pass = judge ? await currentJudgePass() : null;
  const acct = pass ? DEMO_ACCOUNTS.find((a) => a.email === judge) : undefined;
  if (pass && acct) {
    return (
      <>
        <h1 className="text-2xl font-bold text-ink-900">{translate("تسجيل الدخول", "Sign in")}</h1>
        <p className="mb-5 mt-1.5 text-sm text-ink-500">{translate(acct.label, acct.labelEn)}: {translate(acct.desc, acct.descEn)}</p>
        <JudgeLoginForm email={acct.email} ticket={makeTicket(acct.email, pass)} roleLabel={translate(ROLE_LABELS[acct.role as keyof typeof ROLE_LABELS], ROLE_EN[acct.role as keyof typeof ROLE_EN])} />
        <p className="mt-4 text-center text-sm"><a href="/login?judges=open" className="link">{translate("اختيار دور آخر", "Choose another role")}</a></p>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold text-ink-900">{translate("تسجيل الدخول", "Sign in")}</h1>
      <p className="mb-6 mt-1.5 text-sm text-ink-500">{translate("اختر إحدى طريقتي الدخول المتاحتين.", "Choose one of the two sign-in methods.")}</p>
      <AuthMethodTabs active="password" next={next} />
      <LoginForm next={next} demo={isDemo() ? DEMO_ACCOUNTS : undefined} />
      <JudgeLoginSection open={judges === "open"} />
    </>
  );
}
