"use client";
// One-click sign-in (login page) or role switch (account menu) for the fictional demo accounts.
// The server decides whether either is allowed; no password is shown or sent from here.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { useTranslator, useLocale } from "@/components/layout/Preferences";
import { useToast } from "@/components/ui/Toast";
import { localize } from "@/lib/i18n/messages";
import { demoSignInAction, switchDemoRoleAction } from "@/server/actions/auth";
import type { DemoAccount } from "@/lib/demo";
import { cn } from "@/lib/cn";

/** True when a form on the page holds edits that have not been submitted. */
export function hasUnsavedChanges() {
  return [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("main form input, main form textarea, main form select")].some((el) => {
    if (el instanceof HTMLSelectElement) return [...el.options].some((o) => o.selected !== o.defaultSelected);
    if (el.type === "hidden" || el.type === "submit" || el.type === "button") return false;
    if (el.type === "checkbox" || el.type === "radio") return (el as HTMLInputElement).checked !== (el as HTMLInputElement).defaultChecked;
    if (el.type === "file") return ((el as HTMLInputElement).files?.length ?? 0) > 0;
    return el.value !== el.defaultValue;
  });
}

export function DemoRoles({ accounts, mode, current, next, onDone }: { accounts: DemoAccount[]; mode: "signin" | "switch"; current?: string; next?: string; onDone?: () => void }) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string>();

  const go = (email: string) => {
    if (email === current) return;
    if (mode === "switch" && hasUnsavedChanges() && !window.confirm(t("لديك تعديلات غير محفوظة في هذه الصفحة وستُفقد عند تبديل الدور. هل تريد المتابعة؟", "You have unsaved changes on this page that will be lost if you switch roles. Continue?"))) return;
    setBusy(email);
    start(async () => {
      const r: { redirectTo?: string; error?: string } = await (mode === "switch" ? switchDemoRoleAction(email) : demoSignInAction(email, next)).catch(() => ({ error: t("تعذّر الاتصال بالخادم. حاول مرة أخرى.", "Couldn't reach the server. Try again.") }));
      if (r.error) {
        setBusy(undefined);
        toast(localize(r.error, locale) ?? r.error, "error");
        return;
      }
      onDone?.();
      router.push(r.redirectTo ?? "/");
      router.refresh();
    });
  };

  return (
    <ul className={cn("grid", mode === "signin" ? "gap-1.5 sm:grid-cols-2" : "grid-cols-[minmax(0,1fr)] gap-0.5")}>
      {accounts.map((a) => {
        const active = a.email === current;
        return (
          <li key={a.email}>
            <button
              type="button"
              role={mode === "switch" ? "menuitemradio" : undefined}
              aria-checked={mode === "switch" ? active : undefined}
              aria-current={mode === "switch" && active ? "true" : undefined}
              disabled={pending}
              onClick={() => go(a.email)}
              className={cn(
                "flex w-full items-start gap-2.5 rounded-md border text-start transition-colors disabled:cursor-wait",
                mode === "switch" ? "min-h-11 items-center px-2.5 py-1.5" : "px-3 py-2.5",
                active ? "border-brand-300 bg-brand-50" : "border-line bg-surface hover:border-brand-300 hover:bg-brand-50/50",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className={cn("block font-semibold text-ink-900", mode === "switch" ? "text-[13px] leading-4" : "text-sm")}>{t(a.label, a.labelEn)}</span>
                <span title={t(a.desc, a.descEn)} className={cn("mt-0.5 block text-xs text-ink-600", mode === "switch" ? "truncate leading-4" : "leading-5")}>{t(a.desc, a.descEn)}</span>
              </span>
              {busy === a.email ? <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-brand-700" aria-label={t("جارٍ الدخول…", "Signing in…")} />
                : active ? <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-2xs font-semibold text-brand-700"><Check className="size-3.5" aria-hidden />{t("الحالي", "Current")}</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
