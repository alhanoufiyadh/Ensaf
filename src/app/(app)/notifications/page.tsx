import type { Metadata } from "next";
import { BellOff } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { Pagination, sp1, type SP } from "@/components/ui/Table";
import { Tabs } from "@/components/ui/Tabs";
import { MarkAllReadButton, NotificationList } from "@/components/layout/Notifications";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الإشعارات", "Notifications") };
}
const SIZE = 20;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const sp = await searchParams;
  const tab = sp1(sp, "tab") === "unread" ? "unread" : "all";
  const page = Math.max(1, Number(sp1(sp, "page") ?? 1) || 1);
  const where = { userId: me.id, ...(tab === "unread" ? { isRead: false } : {}) };
  const [items, total, unread, all] = await Promise.all([
    db.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * SIZE, take: SIZE }),
    db.notification.count({ where }),
    db.notification.count({ where: { userId: me.id, isRead: false } }),
    db.notification.count({ where: { userId: me.id } }),
  ]);
  return (
    <>
      <PageHeader
        title={t("الإشعارات", "Notifications")}
        description={t("اضغط أي إشعار لفتح ما يخصه؛ يُعلَّم كمقروء تلقائيًا. تُرسل نسخة من الإشعارات المهمة برسالة نصية وبريد إلكتروني (محاكاة).", "Select a notification to open what it is about; it is marked as read automatically. Important ones are also copied by text message and email (simulated).")}
        actions={<MarkAllReadButton />}
      />
      <Card>
        <div className="px-4 pt-2">
          <Tabs base="/notifications" active={tab} tabs={[{ key: "all", label: t("الكل", "All"), count: all }, { key: "unread", label: t("غير المقروءة", "Unread"), count: unread }]} />
        </div>
        {items.length === 0 ? (
          <EmptyState icon={<BellOff className="size-5" strokeWidth={1.6} aria-hidden />} title={tab === "unread" ? t("لا توجد إشعارات غير مقروءة", "No unread notifications") : t("لا توجد إشعارات بعد", "No notifications yet")} />
        ) : (
          <NotificationList items={items.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, isRead: n.isRead, createdAt: n.createdAt.toISOString() }))} />
        )}
        <Pagination page={page} pageSize={SIZE} total={total} path="/notifications" sp={sp} />
      </Card>
    </>
  );
}
