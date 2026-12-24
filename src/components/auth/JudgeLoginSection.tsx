import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { getTranslator } from "@/lib/preferences-server";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { ROLE_LABELS } from "@/lib/constants";
import { ROLE_EN } from "@/lib/i18n/labels";
import { hasJudgePass, judgeEnabled } from "@/server/auth/judge";
import { JudgeCodeForm, JudgeDetails } from "@/components/auth/JudgeForms";

const ORDER = ["BENEFICIARY", "ADMIN", "RESEARCHER", "DEPARTMENT_REP", "PROVIDER_REP", "COMMITTEE_MEMBER"] as const;

/**
 * A collapsed section under the sign-in form for the judging committee: the private code unlocks the demonstration accounts,
 * and choosing one fills the sign-in form (no password is ever shown; the server signs in with a one-time ticket).
 * Hidden entirely when the judges area is not configured, so the ordinary sign-in page is unchanged.
 */
export async function JudgeLoginSection({ open }: { open: boolean }) {
  if (!judgeEnabled()) return null;
  const t = await getTranslator();
  const unlocked = await hasJudgePass();
  return (
    <JudgeDetails defaultOpen={open}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-ink-900 [&::-webkit-details-marker]:hidden">
        <span>{t("دخول تجريبي خاص بلجنة التحكيم", "Judging committee demo sign-in")}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-500 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-line px-4 pb-4 pt-3">
        <p className="mb-3 text-xs leading-5 text-ink-600">{t("استكشف إنصاف من منظور مختلف الأدوار، وعِش رحلة الشكوى من التقديم حتى الإغلاق.", "Explore Ensaf from the perspective of different roles, and live the complaint journey from filing to closing.")}</p>
        {!unlocked ? (
          <JudgeCodeForm back="login" />
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-ink-500">{t("اختر حساباً تجريبياً: تُعبَّأ حقول الدخول تلقائياً ثم تضغط «تسجيل الدخول».", "Choose a demo account: the sign-in fields are filled in for you, then press “Sign in”.")}</p>
            {ORDER.map((role) => {
              const list = DEMO_ACCOUNTS.filter((a) => a.role === role);
              if (!list.length) return null;
              return (
                <section key={role} aria-labelledby={`jl-${role}`}>
                  <h3 id={`jl-${role}`} className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500">{t(ROLE_LABELS[role], ROLE_EN[role])}</h3>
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
        )}
      </div>
    </JudgeDetails>
  );
}
