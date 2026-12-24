import type { Tx } from "@/lib/db";
import { sendEmail, sendSms } from "./messaging";
import { localize } from "@/lib/i18n/messages";

type N = { title: string; body: string; link?: string };

export async function notifyUsers(tx: Tx, userIds: (number | null | undefined)[], n: N) {
  const ids = [...new Set(userIds.filter((x): x is number => typeof x === "number"))];
  if (!ids.length) return;
  await tx.notification.createMany({ data: ids.map((userId) => ({ userId, ...n })) });
}

export async function notifyRole(tx: Tx, role: string, n: N, where: Record<string, unknown> = {}) {
  const users = await tx.user.findMany({ where: { role, isActive: true, ...where }, select: { id: true } });
  await notifyUsers(tx, users.map((u) => u.id), n);
}

/** Important events also produce a simulated email + SMS copy. Title and body may be bilingual
 *  tokens (see lib/i18n/messages): the in-app notification keeps both languages, while the
 *  simulated email/SMS copies are sent in Arabic, the platform's default language. */
export async function notifyWithCopies(tx: Tx, userId: number, n: N) {
  await notifyUsers(tx, [userId], n);
  const u = await tx.user.findUnique({ where: { id: userId }, select: { email: true, mobile: true } });
  if (!u) return;
  const title = localize(n.title, "ar") ?? "";
  await sendEmail(tx, u.email, title, localize(n.body, "ar") ?? "", userId);
  await sendSms(tx, u.mobile, `إنصاف: ${title}`, userId);
}
