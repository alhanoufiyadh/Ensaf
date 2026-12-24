import { getTranslator } from "@/lib/preferences-server";
import { withSectorReturn } from "@/lib/complaint-sector";
import Link from "next/link";
import { cn } from "@/lib/cn";

export async function AuthMethodTabs({ active, next }: { active: "password" | "otp"; next?: string }) {
  const translate = await getTranslator();
  const t = (key: "password" | "otp", href: string, label: string) => (
    <Link href={withSectorReturn(href, next)} aria-current={active === key ? "page" : undefined}
      className={cn("flex-1 rounded-[5px] px-3 py-2 text-center text-sm font-medium transition-colors", active === key ? "bg-surface text-brand-800 shadow-card" : "text-ink-500 hover:text-ink-800")}>
      {label}
    </Link>
  );
  return (
    <div className="mb-6 flex gap-1 rounded-md bg-ink-900/[0.05] p-1" role="navigation" aria-label={translate("طريقة الدخول", "Sign-in method")}>
      {t("password", "/login", translate("البريد وكلمة المرور", "Email and password"))}
      {t("otp", "/login/otp", translate("رقم الجوال ورمز التحقق", "Mobile number and verification code"))}
    </div>
  );
}
