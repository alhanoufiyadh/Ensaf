import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "./session";
import type { Role } from "@/lib/constants";
import { bi } from "@/lib/i18n/messages";

/** For pages: redirect to login, or to /forbidden for a wrong role. */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles.length && !roles.includes(user.role)) redirect("/forbidden");
  return user;
}

export class AuthError extends Error {}

/** For server actions: throws instead of redirecting, caught by runAction(). */
export async function actionUser(...roles: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(bi("انتهت الجلسة. يرجى تسجيل الدخول مجدداً.", "Your session has ended. Please sign in again."));
  if (roles.length && !roles.includes(user.role)) throw new AuthError(bi("ليست لديك صلاحية تنفيذ هذا الإجراء.", "You do not have permission to do this."));
  return user;
}
