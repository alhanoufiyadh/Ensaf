import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslator } from "@/lib/preferences-server";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { ROLE_LABELS } from "@/lib/constants";
import { ROLE_EN } from "@/lib/i18n/labels";
import { hasJudgePass, judgeEnabled } from "@/server/auth/judge";
import { judgeLockAction } from "@/server/actions/judge";
import { JudgeCodeForm } from "@/components/auth/JudgeForms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("دخول لجنة التحكيم", "Judging committee access"), robots: { index: false, follow: false } };
}

const ORDER = ["BENEFICIARY", "ADMIN", "RESEARCHER", "DEPARTMENT_REP", "PROVIDER_REP", "COMMITTEE_MEMBER"] as const;

export default async function JudgesPage() {
  if (!judgeEnabled()) notFound();
  const t = await getTranslator();
  const unlocked = await hasJudgePass();
  if (!unlocked) {
    return (
      <>
        <h1 className="text-2xl font-bold text-ink-900">{t("دخول لجنة التحكيم", "Judging committee access")}</h1>
        <p className="mb-6 mt-1.5 text-sm text-ink-500">{t("أدخل رمز الدخول الخاص مرة واحدة لتجربة أدوار النظام ببيانات وهمية.", "Enter the private access code once to try every system role with fictional data.")}</p>
        <JudgeCodeForm />
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold text-ink-900">{t("اختر الدور الذي تريد تجربته", "Choose the role you want to experience")}</h1>
      <p className="mb-5 mt-1.5 text-sm text-ink-500">{t("حسابات تجريبية ببيانات وهمية. تُعبَّأ نموذج الدخول تلقائيًا، ثم اضغط «تسجيل الدخول». ويمكنك تبديل الدور لاحقًا من قائمة حسابك.", "Demo accounts with fictional data. The sign-in form is filled in for you; just press “Sign in”. You can switch roles later from your account menu.")}</p>
      <div className="space-y-5">
        {ORDER.map((role) => {
          const list = DEMO_ACCOUNTS.filter((a) => a.role === role);
          if (!list.length) return null;
          return (
            <section key={role} aria-labelledby={`r-${role}`}>
              <h2 id={`r-${role}`} className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500">{t(ROLE_LABELS[role], ROLE_EN[role])}</h2>
              <ul className="grid gap-1.5">
                {list.map((a) => (
                  <li key={a.email}>
                    <Link href={`/login?judge=${encodeURIComponent(a.email)}`} className="block min-h-11 rounded-md border border-line bg-surface px-3 py-2.5 hover:border-brand-300 hover:bg-brand-50/50 focus-visible:border-brand-600">
                      <span className="block text-sm font-semibold text-ink-900">{t(a.label, a.labelEn)}</span>
                      <span className="mt-0.5 block text-xs leading-5 text-ink-600">{t(a.desc, a.descEn)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm">
        <Link href="/judges/video" className="link font-semibold">{t("مشاهدة الفيديو التوضيحي الخاص بلجنة التحكيم", "Watch the demonstration video for the judging committee")}</Link>
      </p>
      <form action={judgeLockAction} className="mt-4 text-center">
        <button type="submit" className="link text-sm text-ink-500">{t("إنهاء وصول المحكّمين على هذا الجهاز", "End judges access on this device")}</button>
      </form>
    </>
  );
}
