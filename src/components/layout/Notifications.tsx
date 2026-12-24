"use client";
// Notifications: the bell menu and the full list share one unread counter. Opening a
// notification marks it read at once (optimistic), saves that on the server, and goes to
// the record it is about. If saving fails, the item and the counter go back and a toast says so.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Bell, BellOff, CheckCheck, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { useToast } from "@/components/ui/Toast";
import { localize } from "@/lib/i18n/messages";
import { fmtDateTime, fmtRelative } from "@/lib/format";
import {
  latestNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type NotificationItem,
} from "@/server/actions/account";

type Ctx = {
  unread: number;
  /** Ids read in this page view, so every list shows the same state before the server re-renders. */
  readIds: Set<number>;
  /** Set by "Mark all as read": anything created before this moment counts as read. */
  allReadBefore: number | null;
  open: (n: NotificationItem) => void;
  markAll: () => Promise<void>;
};
const NotificationsCtx = createContext<Ctx | null>(null);

export function useNotifications() {
  const c = useContext(NotificationsCtx);
  if (!c) throw new Error("useNotifications outside NotificationsProvider");
  return c;
}

export function NotificationsProvider({ initialUnread, children }: { initialUnread: number; children: ReactNode }) {
  const [unread, setUnread] = useState(initialUnread);
  const [readIds, setReadIds] = useState<Set<number>>(() => new Set());
  const [allReadBefore, setAllReadBefore] = useState<number | null>(null);
  const toast = useToast();
  const t = useTranslator();
  const router = useRouter();

  // The server count is the truth after each navigation or refresh.
  useEffect(() => {
    setUnread(initialUnread);
  }, [initialUnread]);

  const open = useCallback(
    (n: NotificationItem) => {
      const wasUnread = !n.isRead && !readIds.has(n.id) && !(allReadBefore && Date.parse(n.createdAt) <= allReadBefore);
      if (wasUnread) {
        setReadIds((s) => new Set(s).add(n.id));
        setUnread((u) => Math.max(0, u - 1));
        markNotificationReadAction(n.id)
          .then((r) => {
            if (!r.ok) throw new Error("not saved");
          })
          .catch(() => {
            setReadIds((s) => {
              const next = new Set(s);
              next.delete(n.id);
              return next;
            });
            setUnread((u) => u + 1);
            toast(t("تعذّر تعليم الإشعار كمقروء. حاول مرة أخرى.", "Couldn't mark the notification as read. Please try again."), "error");
          });
      }
      if (n.link) router.push(n.link);
    },
    [readIds, allReadBefore, router, toast, t],
  );

  const markAll = useCallback(async () => {
    const before = unread;
    const prev = allReadBefore;
    setAllReadBefore(Date.now());
    setUnread(0);
    const r = await markAllNotificationsReadAction().catch(() => ({ ok: false }));
    if (!r.ok) {
      setAllReadBefore(prev);
      setUnread(before);
      toast(t("تعذّر تعليم الإشعارات كمقروءة. حاول مرة أخرى.", "Couldn't mark the notifications as read. Please try again."), "error");
      return;
    }
    toast(t("تم تعليم جميع الإشعارات كمقروءة.", "All notifications are marked as read."), "success");
    router.refresh();
  }, [unread, allReadBefore, router, toast, t]);

  return <NotificationsCtx.Provider value={{ unread, readIds, allReadBefore, open, markAll }}>{children}</NotificationsCtx.Provider>;
}

/** Keeps reference numbers (ENS-2026-000034, DEC-2026-0008) in one piece inside Arabic text. */
function isolateRefs(text: string): ReactNode[] {
  return text.split(/([A-Z]{2,4}-\d{4}-\d+)/).map((part, i) => (i % 2 ? <bdi key={i} dir="ltr" className="num whitespace-nowrap">{part}</bdi> : part));
}

function isUnread(n: NotificationItem, c: Ctx) {
  return !n.isRead && !c.readIds.has(n.id) && !(c.allReadBefore && Date.parse(n.createdAt) <= c.allReadBefore);
}

/** One notification as a single button: opening it marks it read and goes to its record. */
export function NotificationRow({ n, compact = false, onOpen }: { n: NotificationItem; compact?: boolean; onOpen?: () => void }) {
  const c = useNotifications();
  const locale = useLocale();
  const t = useTranslator();
  const unread = isUnread(n, c);
  const created = new Date(n.createdAt);
  return (
    <button
      type="button"
      onClick={() => {
        onOpen?.();
        c.open(n);
      }}
      className={cn(
        "flex w-full cursor-pointer gap-3 text-start transition-colors hover:bg-ink-900/[0.04] focus-visible:bg-ink-900/[0.04] active:bg-ink-900/[0.07]",
        compact ? "px-4 py-3" : "px-5 py-4",
        unread && "bg-brand-50/60",
      )}
    >
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-brand-600" : "bg-transparent")} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className={cn("text-sm text-ink-900", unread && "font-semibold")}>
            {localize(n.title, locale)}
            {unread && <span className="sr-only"> {t("(غير مقروء)", "(unread)")}</span>}
          </span>
          <time suppressHydrationWarning className="num text-2xs text-ink-500" dateTime={n.createdAt} title={fmtDateTime(created, locale)}>
            {fmtRelative(created, new Date(), locale)}
          </time>
        </span>
        <span className={cn("mt-1 block text-sm leading-relaxed text-ink-600", compact && "line-clamp-2")}>{isolateRefs(localize(n.body, locale) ?? "")}</span>
      </span>
    </button>
  );
}

/** Full list on /notifications. */
export function NotificationList({ items }: { items: NotificationItem[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((n) => (
        <li key={n.id}>
          <NotificationRow n={n} />
        </li>
      ))}
    </ul>
  );
}

export function MarkAllReadButton() {
  const c = useNotifications();
  const t = useTranslator();
  const [pending, start] = useTransition();
  if (c.unread === 0) return null;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => c.markAll())}
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-semibold text-ink-800 hover:bg-ink-900/5 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <CheckCheck className="size-3.5" aria-hidden />}
      {t("تعليم الكل كمقروء", "Mark all as read")}
    </button>
  );
}

/** Header bell with a menu of the latest notifications. */
export function NotificationBell() {
  const c = useNotifications();
  const t = useTranslator();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<NotificationItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const load = useCallback(async () => {
    setFailed(false);
    const r = await latestNotificationsAction().catch(() => null);
    if (!r) return setFailed(true);
    setData(r.items);
  }, []);

  useEffect(() => {
    if (!open) return;
    load();
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, load]);

  const label = `${t("الإشعارات", "Notifications")}${c.unread ? ` — ${c.unread} ${t("غير مقروءة", "unread")}` : ""}`;
  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="relative grid size-9 cursor-pointer place-items-center rounded-md text-ink-600 hover:bg-ink-900/5 hover:text-ink-900 active:bg-ink-900/10"
      >
        <Bell className="size-5" strokeWidth={1.7} aria-hidden />
        {c.unread > 0 && (
          <span aria-hidden className="num absolute -top-0.5 end-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger-600 px-1 text-2xs font-bold text-white ring-2 ring-surface">
            {c.unread > 99 ? "99+" : c.unread}
          </span>
        )}
      </button>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={t("أحدث الإشعارات", "Latest notifications")}
          className="fixed inset-x-3 top-14 z-40 overflow-hidden rounded-lg border border-line bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:end-0 sm:top-11 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <p className="text-sm font-semibold text-ink-900">{t("الإشعارات", "Notifications")}</p>
            <MarkAllReadButton />
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {failed ? (
              <div className="px-4 py-6 text-center text-sm text-ink-600">
                {t("تعذّر تحميل الإشعارات.", "Couldn't load notifications.")}{" "}
                <button type="button" className="link" onClick={load}>{t("إعادة المحاولة", "Try again")}</button>
              </div>
            ) : data === null ? (
              <ul aria-busy="true" aria-label={t("جارٍ التحميل", "Loading")} className="divide-y divide-line">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="flex gap-3 px-4 py-3">
                    <span className="mt-1 size-2 rounded-full bg-ink-900/10" />
                    <span className="flex-1 space-y-2">
                      <span className="block h-3 w-2/3 animate-pulse rounded bg-ink-900/10" />
                      <span className="block h-3 w-full animate-pulse rounded bg-ink-900/5" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : data.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-sm text-ink-600">
                <BellOff className="size-5 text-ink-400" aria-hidden />
                {t("لا توجد إشعارات بعد", "No notifications yet")}
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {data.map((n) => (
                  <li key={n.id}>
                    <NotificationRow n={n} compact onOpen={() => setOpen(false)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-semibold text-brand-700 hover:bg-ink-900/[0.04]">
            {t("عرض كل الإشعارات", "View all notifications")}
          </Link>
        </div>
      )}
    </div>
  );
}
