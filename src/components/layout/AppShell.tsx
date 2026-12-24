import { getPreferences, getTranslator } from "@/lib/preferences-server";
import { PreferenceControls } from "@/components/layout/Preferences";
import { NotificationBell, NotificationsProvider } from "./Notifications";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants";
import { ROLE_EN, personName } from "@/lib/i18n/labels";
import type { SessionUser } from "@/server/auth/session";
import { Sidebar } from "./Sidebar";
import { UserMenu } from "./UserMenu";
import { DEMO_ACCOUNTS, isDemo, isDemoAccount } from "@/lib/demo";
import { hasJudgePass } from "@/server/auth/judge";
import { STATUS_META, type Status } from "@/server/workflow/transitions";
import { NAV } from "./nav";


export async function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const translate = await getTranslator();
  const { locale } = await getPreferences();
  const judge = await hasJudgePass();
  const unread = await db.notification.count({ where: { userId: user.id, isRead: false } });
  return (
    <NotificationsProvider initialUnread={unread}>
    <div className="relative min-h-dvh">
      {/* Backdrop for the fixed sidebar so it also spans long pages when printed or captured full-page. */}
      <div aria-hidden className="no-print absolute inset-y-0 start-0 hidden w-64 bg-brand-900 lg:block" />
      <div className="lg:ps-64">
        <header className="no-print sticky top-0 z-20 border-b border-line bg-surface">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2">
              <Sidebar groups={NAV[user.role]} roleLabel={translate(ROLE_LABELS[user.role], ROLE_EN[user.role])} orgName={translate(user.orgName ?? "", user.orgNameEn ?? "") || null} />
              <span className="text-sm font-semibold text-ink-800 lg:hidden">{translate("إنصاف", "Ensaf")}</span>
            </div>
            <div className="flex items-center gap-1">
              <PreferenceControls />
              <NotificationBell />
              <span className="mx-1 h-6 w-px bg-line" aria-hidden />
              <UserMenu name={personName(user, locale)} roleLabel={translate(ROLE_LABELS[user.role], ROLE_EN[user.role])} email={user.email} demoAccounts={(isDemo() || judge) && isDemoAccount(user.email) ? DEMO_ACCOUNTS : undefined} />
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
    </NotificationsProvider>
  );
}
