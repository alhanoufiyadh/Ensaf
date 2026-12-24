import { getTranslator } from "@/lib/preferences-server";
import { PreferenceControls } from "@/components/layout/Preferences";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { ROLE_HOME } from "@/lib/constants";
import { Logo } from "@/components/layout/Logo";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const translate = await getTranslator();
  const u = await getCurrentUser();
  if (u) redirect(ROLE_HOME[u.role]);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
      <main id="main" className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label={translate("الصفحة الرئيسية", "Home")}><Logo /></Link>
          <div className="flex items-center gap-2"><PreferenceControls /><Link href="/" className="inline-flex min-h-6 items-center px-1 text-sm text-ink-500 hover:text-brand-700">{translate("العودة للرئيسية", "Back to home")}</Link></div>
        </div>
        <div className="mx-auto flex w-full max-w-[470px] flex-1 flex-col justify-center py-7 sm:py-9">{children}</div>
        <p className="text-center text-xs text-ink-400">{translate("مشروع تدريبي لجهة افتراضية — جميع البيانات وهمية.", "Training project for a fictional organization. All data is fictional.")}</p>
      </main>
      {/* Decorative panel: repeats what the page already says, so it is hidden from assistive technology and uses no headings or landmarks. */}
      <div data-auth-panel className="relative hidden overflow-hidden bg-brand-900 lg:block" aria-hidden>
        <svg className="absolute inset-0 size-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="g" width="56" height="56" patternUnits="userSpaceOnUse">
              <path d="M28 0v56M0 28h56" stroke="#fff" strokeWidth="0.6" />
              <circle cx="28" cy="28" r="10" fill="none" stroke="#fff" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#g)" />
        </svg>
        <div className="relative flex h-full flex-col justify-center px-6 py-10 text-white xl:px-10">
          <p className="text-sm font-semibold text-sand-400">{translate("منصة إنصاف", "Ensaf")}</p>
          <p className="mt-3 text-2xl font-bold leading-snug xl:text-3xl">{translate("شكواك بخطوات واضحة", "A clear path for your complaint")}</p>
          <p className="mt-4 max-w-sm text-sm leading-7 text-brand-100">{translate("قدّم شكواك وتابع دراستها وقرارها من حسابك.", "Submit your complaint and follow its review and decision from your account.")}</p>
        </div>
      </div>
    </div>
  );
}
