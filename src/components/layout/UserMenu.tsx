"use client";
import { useTranslator } from "@/components/layout/Preferences";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Repeat, UserRound } from "lucide-react";
import { DemoRoles } from "@/components/auth/DemoRoles";
import type { DemoAccount } from "@/lib/demo";
import { logoutAction } from "@/server/actions/auth";

export function UserMenu({ name, roleLabel, email, demoAccounts }: { name: string; roleLabel: string; email: string; demoAccounts?: DemoAccount[] }) {
  const translate = useTranslator();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(false), setSwitching(false));
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, []);
  // Name particles (بن، بنت) and titles are skipped when building initials. i18n-ignore
  const initials = name.replace(/^(د\.|أ\.|م\.)\s*/, "").split(" ").filter((w) => w !== "بن" && w !== "بنت").slice(0, 2).map((w) => w[0]).join(" "); // i18n-ignore
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => { setOpen((o) => !o); setSwitching(false); }} aria-haspopup="menu" aria-expanded={open} className="flex items-center gap-2.5 rounded-md py-1 ps-1 pe-2 hover:bg-ink-900/5">
        <span className="grid size-8 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">{initials}</span>
        <span className="hidden text-start leading-tight sm:block">
          <span dir="auto" className="block max-w-[180px] truncate text-sm font-semibold text-ink-900">{name}</span>
          <span className="block text-2xs text-ink-500">{roleLabel}</span>
        </span>
        <ChevronDown className="size-4 text-ink-400" />
      </button>
      {open && (
        <div role="menu" className={`absolute end-0 top-full z-40 mt-1.5 overflow-hidden rounded-md border border-line bg-surface shadow-pop ${switching ? "w-[min(22rem,calc(100vw-1.5rem))]" : "w-64"}`}>
          <div className="border-b border-line px-4 py-3">
            <p dir="auto" className="truncate text-sm font-semibold">{name}</p>
            <p className="ltr truncate text-end text-xs text-ink-500">{email}</p>
            {demoAccounts && <p className="mt-1.5 inline-flex rounded bg-warning-50 px-1.5 py-0.5 text-2xs font-semibold text-warning-700">{translate(`حساب تجريبي · ${roleLabel}`, `Demo account · ${roleLabel}`)}</p>}
          </div>
          {demoAccounts && (switching ? (
            <div className="max-h-[60vh] overflow-y-auto border-b border-line p-2">
              <p className="px-1.5 pb-2 text-xs font-semibold text-ink-700">{translate("تبديل الدور التجريبي", "Switch demo role")}</p>
              <DemoRoles accounts={demoAccounts} mode="switch" current={email} onDone={() => { setOpen(false); setSwitching(false); }} />
            </div>
          ) : (
            <button role="menuitem" type="button" onClick={() => setSwitching(true)} aria-haspopup="true" className="flex w-full items-center gap-2.5 border-b border-line px-4 py-2.5 text-sm hover:bg-subtle">
              <Repeat className="size-4 text-ink-500" aria-hidden />{translate("تبديل الدور التجريبي", "Switch demo role")}</button>
          ))}
          <Link role="menuitem" href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-subtle">
            <UserRound className="size-4 text-ink-500" />{translate("الملف الشخصي وكلمة المرور", "Profile and password")}</Link>
          <form action={logoutAction}>
            <button role="menuitem" type="submit" className="flex w-full items-center gap-2.5 border-t border-line px-4 py-2.5 text-sm text-danger-600 hover:bg-danger-50">
              <LogOut className="size-4" />{translate("تسجيل الخروج", "Sign out")}</button>
          </form>
        </div>
      )}
    </div>
  );
}
