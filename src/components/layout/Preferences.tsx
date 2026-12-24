"use client";

import { createContext, useContext, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Languages, Moon, Sun } from "lucide-react";
import { AccessibilityProvider, AccessibilityTools } from "./Accessibility";
import { LOCALE_COOKIE, THEME_COOKIE, translator, type Locale, type Theme } from "@/lib/preferences";

const PreferencesContext = createContext<{ locale: Locale; theme: Theme }>({ locale: "ar", theme: "light" });

export function PreferencesProvider({ locale, theme, children }: { locale: Locale; theme: Theme; children: ReactNode }) {
  return <PreferencesContext.Provider value={{ locale, theme }}><AccessibilityProvider>{children}</AccessibilityProvider></PreferencesContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(PreferencesContext).locale;
}

export function useTranslator() {
  return translator(useContext(PreferencesContext).locale);
}

export function PreferenceControls() {
  const { locale, theme } = useContext(PreferencesContext);
  const t = translator(locale);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const change = (name: string, value: string) => {
    document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    startTransition(() => router.refresh());
  };
  const buttonClass = "inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-ink-700 hover:bg-ink-900/5 disabled:opacity-60";
  return (
    <div role="group" aria-label={t("تفضيلات العرض", "Display preferences")} className="no-print inline-flex shrink-0 items-center gap-0.5">
      <button type="button" disabled={pending} aria-pressed={theme === "dark"} aria-label={t("الوضع الداكن", "Dark mode")} title={theme === "dark" ? t("تفعيل الوضع الفاتح", "Switch to light mode") : t("تفعيل الوضع الداكن", "Switch to dark mode")} className={buttonClass} onClick={() => change(THEME_COOKIE, theme === "dark" ? "light" : "dark")}>
        {theme === "dark" ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
      </button>
      <button type="button" disabled={pending} aria-label={t("التبديل إلى الإنجليزية", "Switch to Arabic")} lang={locale} className={buttonClass} onClick={() => change(LOCALE_COOKIE, locale === "ar" ? "en" : "ar")}>
        <Languages className="size-4" aria-hidden />
        <span lang={locale === "ar" ? "en" : "ar"}>{locale === "ar" ? "EN" : "عربي" /* i18n-ignore: each language names itself */}</span>
      </button>
      <AccessibilityTools locale={locale} />
    </div>
  );
}
