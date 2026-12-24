import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import type { Role } from "@/lib/constants";

export const SESSION_COOKIE = "ensaf_session";
const HOURS = Number(process.env.SESSION_HOURS ?? 8);

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + HOURS * 3600_000);
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await db.session.create({ data: { id: hashToken(token), userId, expiresAt, userAgent: ua } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}

export type SessionUser = {
  id: number;
  fullName: string;
  /** English name for seeded demo personas (falls back to fullName). */
  fullNameEn: string | null;
  email: string;
  mobile: string;
  role: Role;
  teamId: number | null;
  departmentId: number | null;
  providerId: number | null;
  orgName: string | null;
  /** English organisation name (falls back to the Arabic one). */
  orgNameEn: string | null;
};

/** Current user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: { include: { team: true, department: true, provider: true } } },
  });
  if (!s || s.expiresAt < new Date() || !s.user.isActive) return null;
  const u = s.user;
  return {
    id: u.id,
    fullName: u.fullName,
    fullNameEn: u.fullNameEn,
    email: u.email,
    mobile: u.mobile,
    role: u.role as Role,
    teamId: u.teamId,
    departmentId: u.departmentId,
    providerId: u.providerId,
    orgName: u.team?.nameAr ?? u.department?.nameAr ?? u.provider?.nameAr ?? null,
    orgNameEn: (u.team ?? u.department ?? u.provider) ? ((u.team ?? u.department ?? u.provider)!.nameEn ?? (u.team ?? u.department ?? u.provider)!.nameAr) : null,
  };
});

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  // Behind the Cloudflare tunnel the visitor address is in cf-connecting-ip.
  return h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "127.0.0.1";
}
