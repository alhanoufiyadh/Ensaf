"use server";
import { isSharedDemoAccount } from "@/lib/demo";
import { DomainError } from "@/server/workflow/engine";
import { bi, V } from "@/lib/i18n/messages";
import { z } from "zod";
import { db } from "@/lib/db";
import { runAction, type ActionState } from "@/lib/action";
import { actionUser } from "@/server/auth/guards";
import { clientIp } from "@/server/auth/session";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { passwordSchema, mobileSchema } from "@/lib/validation";
import { audit } from "@/server/services/audit";

export async function markNotificationsReadAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser();
    const id = Number(fd.get("id") ?? 0);
    const r = await db.notification.updateMany({ where: { userId: me.id, isRead: false, ...(id ? { id } : {}) }, data: { isRead: true } });
    return { ok: true, message: id ? undefined : r.count ? bi("تم تعليم جميع الإشعارات كمقروءة.", "All notifications are marked as read.") : bi("لا توجد إشعارات غير مقروءة.", "There are no unread notifications.") };
  });
}

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser();
    if (isSharedDemoAccount(me.email)) throw new DomainError(bi("هذا حساب تجريبي مشترك؛ بياناته للقراءة فقط.", "This is a shared demo account; its details are read-only."));
    const { mobile } = z.object({ mobile: mobileSchema }).parse({ mobile: fd.get("mobile") });
    if (mobile !== me.mobile && (await db.user.findUnique({ where: { mobile } })))
      return { fieldErrors: { mobile: bi("رقم الجوال مسجل لحساب آخر", "This mobile number belongs to another account") } };
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: me.id }, data: { mobile } });
      await audit(tx, { userId: me.id, action: "PROFILE_UPDATED", entityType: "User", entityId: me.id, oldValue: { mobile: me.mobile }, newValue: { mobile }, ipAddress: await clientIp() });
    });
    return { ok: true, message: bi("تم حفظ بياناتك.", "Your details have been saved.") };
  });
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser();
    if (isSharedDemoAccount(me.email)) throw new DomainError(bi("لا يمكن تغيير كلمة مرور حساب تجريبي مشترك.", "The password of a shared demo account cannot be changed."));
    const current = String(fd.get("current") ?? "");
    const { password: next } = z.object({ password: passwordSchema }).parse({ password: fd.get("password") });
    if (!fd.get("confirm")) return { fieldErrors: { confirm: V.required("confirmPassword") } };
    if (next !== fd.get("confirm")) return { fieldErrors: { confirm: V.passwordMismatch() } };
    const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!(await verifyPassword(current, u.passwordHash))) return { fieldErrors: { current: bi("كلمة المرور الحالية غير صحيحة", "The current password is incorrect") } };
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(next) } });
      await audit(tx, { userId: me.id, action: "PASSWORD_CHANGED", entityType: "User", entityId: me.id, ipAddress: await clientIp() });
    });
    return { ok: true, message: bi("تم تغيير كلمة المرور.", "Your password has been changed.") };
  });
}

/** One notification read by its owner (called directly from the client, not through a form). */
export async function markNotificationReadAction(id: number): Promise<{ ok: boolean }> {
  try {
    const me = await actionUser();
    if (!Number.isInteger(id) || id <= 0) return { ok: false };
    await db.notification.updateMany({ where: { id, userId: me.id }, data: { isRead: true } });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** All of the user's notifications read; returns false on failure so the client can roll back. */
export async function markAllNotificationsReadAction(): Promise<{ ok: boolean }> {
  try {
    const me = await actionUser();
    await db.notification.updateMany({ where: { userId: me.id, isRead: false }, data: { isRead: true } });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export type NotificationItem = { id: number; title: string; body: string; link: string | null; isRead: boolean; createdAt: string };

/** Latest notifications for the bell menu (text stays bilingual; the client localizes it). */
export async function latestNotificationsAction(): Promise<{ items: NotificationItem[]; unread: number } | null> {
  try {
    const me = await actionUser();
    const [rows, unread] = await Promise.all([
      db.notification.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 8 }),
      db.notification.count({ where: { userId: me.id, isRead: false } }),
    ]);
    return { items: rows.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, isRead: n.isRead, createdAt: n.createdAt.toISOString() })), unread };
  } catch {
    return null;
  }
}
