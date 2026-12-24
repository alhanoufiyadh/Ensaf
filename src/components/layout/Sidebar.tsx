"use client";
import { useTranslator } from "@/components/layout/Preferences";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Archive, BarChart3, BellRing, FilePlus2, Files, Gavel, History, Home, Inbox, LayoutDashboard, Mail, Menu, PlayCircle, Settings, ShieldCheck, Users, X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { NavGroup } from "./nav";
import { Logo } from "./Logo";

const ICONS = {
  home: Home, guide: PlayCircle, filePlus: FilePlus2, files: Files, dashboard: LayoutDashboard, users: Users, chart: BarChart3,
  shield: ShieldCheck, settings: Settings, history: History, mail: Mail, inbox: Inbox, gavel: Gavel, archive: Archive, alert: BellRing,
} as const;

function NavList({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const translate = useTranslator();
  const path = usePathname();
  const isActive = (href: string, exact?: boolean) => {
    if (exact) return path === href;
    if (path === href) return true;
    if (!path.startsWith(href + "/")) return false;
    // a more specific sibling item wins (e.g. /complaints/new vs /complaints)
    const all = groups.flatMap((g) => g.items.map((i) => i.href));
    return !all.some((h) => h !== href && h.startsWith(href + "/") && (path === h || path.startsWith(h + "/")));
  };
  return (
    <nav aria-label={translate("القائمة الرئيسية", "Main navigation")} className="space-y-6">
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.title && <p className="mb-2 px-3 text-2xs font-semibold text-brand-200/80">{translate(g.title, g.titleEn ?? g.title)}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const Icon = ICONS[it.icon as keyof typeof ICONS] ?? Home;
              const on = isActive(it.href, it.exact);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                      on ? "bg-white/10 font-semibold text-white" : "text-brand-100/85 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {on && <span aria-hidden className="absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-sand-400" />}
                    <Icon className="size-[18px] shrink-0" strokeWidth={1.7} />
                    {translate(it.label, it.labelEn)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar({ groups, roleLabel, orgName }: { groups: NavGroup[]; roleLabel: string; orgName: string | null }) {
  const translate = useTranslator();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const panel = (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-6">
        <Link href="/" aria-label={translate("إنصاف — الصفحة الرئيسية", "Ensaf — Home")}>
          <Logo inverted />
        </Link>
      </div>
      <div className="mx-4 mb-5 rounded-md border border-white/10 bg-white/5 px-3 py-2.5">
        <p className="text-2xs text-brand-200">{translate("مساحة العمل", "Workspace")}</p>
        <p className="text-sm font-semibold text-white">{roleLabel}</p>
        {orgName && <p className="mt-0.5 truncate text-xs text-brand-100/80">{orgName}</p>}
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-6">
        <NavList groups={groups} onNavigate={() => setOpen(false)} />
      </div>
      <p className="border-t border-white/10 px-5 py-4 text-2xs leading-relaxed text-brand-200/70">{translate("مشروع تدريبي — جهة افتراضية. لا يمثل أي جهة حكومية.", "Training project for a fictional organization.")}</p>
    </div>
  );
  return (
    <>
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 bg-brand-900 lg:block">{panel}</aside>
      <button type="button" onClick={() => setOpen(true)} aria-label={translate("فتح القائمة", "Open menu")} className="no-print grid size-9 place-items-center rounded-md text-ink-700 hover:bg-ink-900/5 lg:hidden">
        <Menu className="size-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={translate("القائمة", "Menu")}>
          <div className="absolute inset-0 bg-ink-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 max-w-[85vw] bg-brand-900 shadow-pop">
            <button type="button" onClick={() => setOpen(false)} aria-label={translate("إغلاق القائمة", "Close menu")} className="absolute end-3 top-5 rounded p-1 text-brand-100 hover:bg-white/10">
              <X className="size-5" />
            </button>
            {panel}
          </aside>
        </div>
      )}
    </>
  );
}
