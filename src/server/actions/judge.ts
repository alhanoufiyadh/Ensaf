"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { bi } from "@/lib/i18n/messages";
import { runAction, type ActionState } from "@/lib/action";
import { ROLE_HOME, type Role } from "@/lib/constants";
import { LOCALE_COOKIE } from "@/lib/preferences";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { clientIp, createSession, destroySession } from "@/server/auth/session";
import { checkJudgeCode, consumeTicket, currentJudgePass, grantJudgePass, revokeJudgePass } from "@/server/auth/judge";
import { rateLimit } from "@/server/services/abuse";
import { audit } from "@/server/services/audit";

/** Step 1: the private access code unlocks the judges area (never logged, never stored). */
export async function judgeUnlockAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    await rateLimit("judge");
    const ip = await clientIp();
    if (!(await checkJudgeCode(String(fd.get("code") ?? "").trim()))) {
      await audit(db, { userId: null, action: "JUDGE_ACCESS_DENIED", entityType: "JudgeAccess", ipAddress: ip });
      return { error: bi("رمز الدخول غير صحيح أو لم يعد صالحًا.", "The access code is incorrect or no longer valid.") };
    }
    await grantJudgePass();
    await audit(db, { userId: null, action: "JUDGE_ACCESS_GRANTED", entityType: "JudgeAccess", ipAddress: ip });
    const back = String(fd.get("back") ?? ""); // only the two known pages may be returned to
    return { ok: true, redirectTo: back === "login" ? "/login?judges=open" : "/judges" };
  });
}

/** Step 2: sign in to one fictional demonstration account with a one-time ticket (no password involved). */
export async function judgeSignInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    await rateLimit("judgeSwitch");
    const pass = await currentJudgePass();
    const email = pass ? consumeTicket(String(fd.get("ticket") ?? ""), pass) : null;
    const demo = email ? DEMO_ACCOUNTS.find((a) => a.email === email) : undefined;
    const user = demo ? await db.user.findUnique({ where: { email: demo.email } }) : null;
    if (!user || !user.isActive) return { error: bi("انتهت صلاحية جلسة المحكّم أو الطلب. اختر الدور من صفحة المحكّمين مرة أخرى.", "The judges session or request has expired. Choose the role again from the judges page.") };
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
      await audit(tx, { userId: user.id, action: "LOGIN", entityType: "User", entityId: user.id, newValue: { method: "judge" }, ipAddress: ip });
    });
    await destroySession();
    await createSession(user.id);
    const loc = (demo as { defaultLocale?: "ar" | "en" }).defaultLocale;
    if (loc) (await cookies()).set(LOCALE_COOKIE, loc, { path: "/", maxAge: 31536000, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return { ok: true, redirectTo: ROLE_HOME[user.role as Role] };
  });
}

export async function judgeLockAction() {
  await revokeJudgePass();
  redirect("/judges");
}
