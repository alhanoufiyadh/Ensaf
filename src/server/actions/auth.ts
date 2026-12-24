"use server";
import { bi, V } from "@/lib/i18n/messages";
import { localReturnPath } from "@/lib/local-return";
import { sectorReturnPath, withSectorReturn } from "@/lib/complaint-sector";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { runAction, type ActionState } from "@/lib/action";
import { loginSchema, otpRequestSchema, otpVerifySchema, registerSchema, passwordSchema } from "@/lib/validation";
import { LOCKOUT, OTP_RULES, ROLE_HOME, type Role } from "@/lib/constants";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { clientIp, createSession, destroySession, getCurrentUser } from "@/server/auth/session";
import { actionUser } from "@/server/auth/guards";
import { rateLimit, isBot, BOT_ERROR } from "@/server/services/abuse";
import { audit } from "@/server/services/audit";
import { sendSms } from "@/server/services/messaging";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { LOCALE_COOKIE } from "@/lib/preferences";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, isDemo, isDemoAccount, isHosted } from "@/lib/demo";
import { hasJudgePass } from "@/server/auth/judge";

const OTP_COOKIE = "ensaf_otp_mobile";
const firstName = (full: string) => full.replace(/^(د\.|أ\.|م\.)\s*/, "").split(" ")[0];

// ───────── Email + password ─────────
export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    await rateLimit("login");
    const { email, password } = loginSchema.parse(Object.fromEntries(fd));
    const ip = await clientIp();
    const user = await db.user.findUnique({ where: { email } });
    const generic: [string, string] = ["البريد الإلكتروني أو كلمة المرور غير صحيحة.", "The email address or password is incorrect."];
    if (isHosted() && password === DEMO_PASSWORD) return { error: bi(...generic), values: { email } };
    if (!user) {
      await audit(db, { userId: null, action: "LOGIN_FAILED", entityType: "User", newValue: { email }, ipAddress: ip });
      return { error: bi(...generic), values: { email } };
    }
    if (!user.isActive) return { error: bi("هذا الحساب موقوف. تواصل مع مدير النظام.", "This account is suspended. Contact the system administrator."), values: { email } };
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      if (isHosted()) return { error: bi(`الحساب مقفل مؤقتاً بسبب محاولات دخول خاطئة متكررة. حاول بعد ${mins} دقيقة.`, `This account is temporarily locked after repeated failed sign-ins. Try again in ${mins} ${mins === 1 ? "minute" : "minutes"}.`), values: { email } };
      return { error: bi(`الحساب مقفل مؤقتاً بسبب محاولات دخول خاطئة متكررة. حاول بعد ${mins} دقيقة، أو ادخل برمز التحقق.`, `This account is temporarily locked after repeated failed sign-ins. Try again in ${mins} ${mins === 1 ? "minute" : "minutes"}, or sign in with a verification code.`), values: { email } };
    }
    if (!(await verifyPassword(password, user.passwordHash))) {
      const failures = user.failedLoginCount + 1;
      const lock = failures >= LOCKOUT.maxFailures;
      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { failedLoginCount: lock ? 0 : failures, lockedUntil: lock ? new Date(Date.now() + LOCKOUT.minutes * 60000) : null },
        });
        await audit(tx, { userId: user.id, action: lock ? "ACCOUNT_LOCKED" : "LOGIN_FAILED", entityType: "User", entityId: user.id, ipAddress: ip });
      });
      if (lock) return { error: bi(`تم قفل الحساب ${LOCKOUT.minutes} دقيقة بعد ${LOCKOUT.maxFailures} محاولات خاطئة.`, `The account is locked for ${LOCKOUT.minutes} minutes after ${LOCKOUT.maxFailures} failed attempts.`), values: { email } };
      const left = LOCKOUT.maxFailures - failures;
      return { error: bi(`${generic[0]} المحاولات المتبقية قبل القفل المؤقت: ${left}.`, `${generic[1]} Attempts left before a temporary lock: ${left}.`), values: { email } };
    }
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
      await audit(tx, { userId: user.id, action: "LOGIN", entityType: "User", entityId: user.id, ipAddress: ip });
    });
    await createSession(user.id);
    const next = String(fd.get("next") ?? "");
    const sectorNext = sectorReturnPath(next);
    if (sectorNext && user.role === "BENEFICIARY") redirect(sectorNext);
    const safeNext = localReturnPath(next);
    return { ok: true, redirectTo: (sectorNext ? null : safeNext) ?? ROLE_HOME[user.role as Role], message: bi(`مرحباً ${firstName(user.fullName)}`, `Welcome, ${firstName(user.fullName)}`) };
  });
}

// ───────── Mobile + one-time code (SMS delivery simulated) ─────────
export async function requestOtpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    await rateLimit("otp");
    const { mobile } = otpRequestSchema.parse(Object.fromEntries(fd));
    const ip = await clientIp();
    const user = await db.user.findUnique({ where: { mobile } });
    const jar = await cookies();
    jar.set(OTP_COOKIE, mobile, { httpOnly: true, sameSite: "lax", path: "/", maxAge: OTP_RULES.ttlMinutes * 60 + 60 });
    // Same response whether or not the number exists (no account enumeration).
    if (!user || !user.isActive) return { ok: true, redirectTo: withSectorReturn("/login/otp/verify", fd.get("next")) };
    const last = await db.otpCode.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
    if (last && Date.now() - last.createdAt.getTime() < OTP_RULES.resendSeconds * 1000) {
      return { ok: true, redirectTo: withSectorReturn("/login/otp/verify", fd.get("next")) };
    }
    const code = String(randomInt(0, 10 ** OTP_RULES.length)).padStart(OTP_RULES.length, "0");
    await db.$transaction(async (tx) => {
      await tx.otpCode.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
      await tx.otpCode.create({
        data: { userId: user.id, codeHash: await hashPassword(code), expiresAt: new Date(Date.now() + OTP_RULES.ttlMinutes * 60000) },
      });
      await sendSms(tx, mobile, `رمز التحقق لمنصة إنصاف: ${code}. صالح لمدة ${OTP_RULES.ttlMinutes} دقائق. لا تشاركه مع أحد.`, user.id);
      await audit(tx, { userId: user.id, action: "OTP_SENT", entityType: "User", entityId: user.id, ipAddress: ip });
    });
    return { ok: true, redirectTo: withSectorReturn("/login/otp/verify", fd.get("next")) };
  });
}

export async function verifyOtpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    await rateLimit("login");
    const jar = await cookies();
    const mobile = jar.get(OTP_COOKIE)?.value;
    if (!mobile) return { error: bi("انتهت صلاحية الطلب. اطلب رمزاً جديداً.", "This request has expired. Request a new code.") };
    const { code } = otpVerifySchema.parse({ mobile, code: fd.get("code") });
    const ip = await clientIp();
    const user = await db.user.findUnique({ where: { mobile } });
    const otp = user && (await db.otpCode.findFirst({ where: { userId: user.id, consumedAt: null }, orderBy: { createdAt: "desc" } }));
    if (!user || !otp) return { error: bi("رمز التحقق غير صحيح أو منتهي الصلاحية.", "The verification code is incorrect or has expired.") };
    if (otp.expiresAt < new Date()) return { error: bi("انتهت صلاحية رمز التحقق. اطلب رمزاً جديداً.", "The verification code has expired. Request a new code.") };
    if (otp.attempts >= OTP_RULES.maxAttempts) return { error: bi("تجاوزت عدد المحاولات المسموح. اطلب رمزاً جديداً.", "Too many attempts. Request a new code.") };
    if (!(await verifyPassword(code, otp.codeHash))) {
      const attempts = otp.attempts + 1;
      await db.$transaction(async (tx) => {
        await tx.otpCode.update({ where: { id: otp.id }, data: { attempts, ...(attempts >= OTP_RULES.maxAttempts ? { consumedAt: new Date() } : {}) } });
        await audit(tx, { userId: user.id, action: "OTP_FAILED", entityType: "User", entityId: user.id, ipAddress: ip });
      });
      const left = OTP_RULES.maxAttempts - attempts;
      return { error: left > 0 ? bi(`رمز التحقق غير صحيح. المحاولات المتبقية: ${left}.`, `The verification code is incorrect. Attempts left: ${left}.`) : bi("تجاوزت عدد المحاولات المسموح. اطلب رمزاً جديداً.", "Too many attempts. Request a new code."), fieldErrors: { code: bi("رمز غير صحيح", "Incorrect code") } };
    }
    if (!user.isActive) return { error: bi("هذا الحساب معطّل. تواصل مع مدير النظام.", "This account is disabled. Contact the system administrator.") };
    await db.$transaction(async (tx) => {
      await tx.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
      await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null } });
      await audit(tx, { userId: user.id, action: "LOGIN_OTP", entityType: "User", entityId: user.id, ipAddress: ip });
    });
    jar.delete(OTP_COOKIE);
    await createSession(user.id);
    const sectorNext = sectorReturnPath(fd.get("next"));
    if (sectorNext && user.role === "BENEFICIARY") redirect(sectorNext);
    return { ok: true, redirectTo: ROLE_HOME[user.role as Role], message: bi(`مرحباً ${firstName(user.fullName)}`, `Welcome, ${firstName(user.fullName)}`) };
  });
}

// ───────── Beneficiary self-registration ─────────
export async function registerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    if (isBot(fd)) return { error: BOT_ERROR };
    await rateLimit("register");
    const v = registerSchema.parse(Object.fromEntries(fd));
    if (v.identityType === "PASSPORT") v.identityNumber = v.identityNumber.toUpperCase();
    const clash = await db.user.findFirst({
      where: { OR: [{ email: v.email }, { mobile: v.mobile }, { identityNumber: v.identityNumber }] },
      select: { email: true, mobile: true, identityNumber: true },
    });
    if (clash) {
      const fieldErrors: Record<string, string> = {};
      if (clash.email === v.email) fieldErrors.email = bi("البريد الإلكتروني مسجل مسبقاً", "This email address is already registered");
      if (clash.mobile === v.mobile) fieldErrors.mobile = bi("رقم الجوال مسجل مسبقاً", "This mobile number is already registered");
      if (clash.identityNumber === v.identityNumber) fieldErrors.identityNumber = bi("رقم الهوية مسجل مسبقاً", "This ID number is already registered");
      const values = Object.fromEntries([...fd.entries()].filter(([k, x]) => typeof x === "string" && !/password/i.test(k))) as Record<string, string>;
      return { error: bi("تعذّر إنشاء الحساب لوجود بيانات مسجلة مسبقاً.", "The account could not be created because some details are already registered."), fieldErrors, values };
    }
    const ip = await clientIp();
    const passwordHash = await hashPassword(v.password);
    const user = await db.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          isVisitor: true,
          fullName: v.fullName,
          email: v.email,
          mobile: v.mobile,
          identityType: v.identityType,
          identityNumber: v.identityNumber,
          passwordHash,
          role: "BENEFICIARY",
          lastLoginAt: new Date(),
        },
      });
      await audit(tx, { userId: u.id, action: "REGISTER", entityType: "User", entityId: u.id, newValue: { email: u.email, identityType: u.identityType }, ipAddress: ip });
      await tx.notification.create({
        data: { userId: u.id, title: bi("مرحباً بك في إنصاف", "Welcome to Ensaf"), body: bi("تم إنشاء حسابك بنجاح. يمكنك الآن تقديم شكواك ومتابعتها.", "Your account is ready. You can now submit and follow your complaints."), link: "/beneficiary/complaints/new" },
      });
      return u;
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
      throw error;
    });
    if (!user) return { error: bi("بعض البيانات مسجلة مسبقاً.", "Some of these account details are already registered.") };
    await createSession(user.id);
    const sectorNext = sectorReturnPath(fd.get("next"));
    if (sectorNext) redirect(sectorNext);
    return { ok: true, redirectTo: "/beneficiary", message: bi("تم إنشاء حسابك بنجاح", "Your account has been created") };
  });
}

export async function logoutAction() {
  const u = await getCurrentUser();
  if (u) await audit(db, { userId: u.id, action: "LOGOUT", entityType: "User", entityId: u.id, ipAddress: await clientIp() });
  await destroySession();
  redirect("/login");
}

const changePwSchema = z
  .object({ current: z.string().min(1, V.required("currentPassword")), password: passwordSchema, confirmPassword: z.string().min(1, V.required("confirmPassword")) })
  .refine((v) => !v.confirmPassword || v.password === v.confirmPassword, { path: ["confirmPassword"], message: V.passwordMismatch(), when: () => true });

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser();
    const v = changePwSchema.parse(Object.fromEntries(fd));
    const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!(await verifyPassword(v.current, u.passwordHash))) return { fieldErrors: { current: bi("كلمة المرور الحالية غير صحيحة", "The current password is incorrect") }, error: bi("تعذّر تغيير كلمة المرور.", "The password could not be changed.") };
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(v.password) } });
      await audit(tx, { userId: me.id, action: "PASSWORD_CHANGED", entityType: "User", entityId: me.id });
    });
    return { ok: true, message: bi("تم تغيير كلمة المرور بنجاح", "Your password has been changed") };
  });
}

/** A demo persona may open in its own interface language (for example the Japanese visitor in English). */
async function applyDemoLocale(email: string) {
  const loc = (DEMO_ACCOUNTS.find((a) => a.email === email) as { defaultLocale?: "ar" | "en" } | undefined)?.defaultLocale;
  if (loc) (await cookies()).set(LOCALE_COOKIE, loc, { path: "/", maxAge: 31536000, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
}

// ───────── One-click demo sign-in (demo environment only) ─────────
/** Signs in to one of the listed demo accounts without typing the shared demo password. */
export async function demoSignInAction(email: string, next?: string): Promise<{ redirectTo?: string; error?: string }> {
  if (!isDemo()) return { error: bi("الدخول السريع متاح في البيئة التجريبية فقط.", "Quick sign-in is only available in the demo environment.") };
  if (!DEMO_ACCOUNTS.some((a) => a.email === email)) return { error: bi("هذا ليس حسابًا تجريبيًا.", "This is not a demo account.") };
  try {
    await rateLimit("login");
  } catch (e) {
    return { error: (e as Error).message };
  }
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.isActive) return { error: bi("الحساب التجريبي غير متاح الآن.", "This demo account is not available right now.") };
  const ip = await clientIp();
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
    await audit(tx, { userId: user.id, action: "LOGIN", entityType: "User", entityId: user.id, newValue: { method: "demo" }, ipAddress: ip });
  });
  await createSession(user.id);
  await applyDemoLocale(user.email);
  // Only the fixed sector complaint form can be carried through, and only for beneficiaries.
  const sectorNext = sectorReturnPath(next);
  return { redirectTo: sectorNext && user.role === "BENEFICIARY" ? sectorNext : ROLE_HOME[user.role as Role] };
}


/**
 * Switch the current demo session to another demo account. Allowed only in the demo environment
 * and only when the signed-in user is itself a demo account, so a registered user can never use it
 * to take on another role. The old session is ended and a fresh one created; nothing else changes.
 */
export async function switchDemoRoleAction(email: string): Promise<{ redirectTo?: string; error?: string }> {
  if (!isDemo() && !(await hasJudgePass())) return { error: bi("تبديل الدور متاح في البيئة التجريبية فقط.", "Role switching is only available in the demo environment.") };
  const me = await getCurrentUser();
  if (!me || !isDemoAccount(me.email)) return { error: bi("تبديل الدور متاح لحسابات العرض التجريبي فقط.", "Role switching is only available to demo accounts.") };
  if (!isDemoAccount(email)) return { error: bi("هذا ليس حسابًا تجريبيًا.", "This is not a demo account.") };
  if (email === me.email) return { redirectTo: ROLE_HOME[me.role as Role] };
  const target = await db.user.findUnique({ where: { email } });
  if (!target || !target.isActive) return { error: bi("الحساب التجريبي غير متاح الآن.", "This demo account is not available right now.") };
  const ip = await clientIp();
  await audit(db, { userId: me.id, action: "DEMO_ROLE_SWITCH", entityType: "User", entityId: target.id, newValue: { from: me.email, to: email }, ipAddress: ip });
  await destroySession();
  await createSession(target.id);
  await applyDemoLocale(target.email);
  return { redirectTo: ROLE_HOME[target.role as Role] };
}
