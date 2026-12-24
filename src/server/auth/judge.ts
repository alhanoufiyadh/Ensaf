import "server-only";
// Judges-only access: a revocable private code unlocks a signed, HttpOnly "judges pass" cookie.
// The pass never contains the code or any account password. Role sign-in then uses a short-lived,
// single-use ticket bound to that pass, so no credential is ever sent to the browser.
import { cookies } from "next/headers";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";

export const JUDGE_COOKIE = "ensaf_judge";
const PASS_HOURS = 12;
const TICKET_SECONDS = 120;

const secret = () => process.env.JUDGE_PASS_SECRET ?? "";
const codeHashes = () => (process.env.JUDGE_CODE_HASHES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const epoch = () => process.env.JUDGE_PASS_EPOCH ?? "1";
const sign = (m: string) => createHmac("sha256", secret()).update(m).digest("base64url");
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** The judges area exists only when a secret and at least one code hash are configured. */
export const judgeEnabled = () => secret().length >= 32 && codeHashes().length > 0;

export async function checkJudgeCode(code: string): Promise<boolean> {
  if (!judgeEnabled() || !code || code.length > 128) return false;
  let ok = false;
  for (const h of codeHashes()) if (await bcrypt.compare(code, h).catch(() => false)) ok = true;
  return ok;
}

export async function grantJudgePass() {
  const exp = Date.now() + PASS_HOURS * 3600_000;
  const body = `${exp}.${epoch()}.${randomBytes(12).toString("base64url")}`;
  (await cookies()).set(JUDGE_COOKIE, `${body}.${sign(body)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: new Date(exp) });
}

export async function revokeJudgePass() {
  (await cookies()).delete(JUDGE_COOKIE);
}

function validPass(raw: string | undefined): raw is string {
  if (!raw || !judgeEnabled()) return false;
  const i = raw.lastIndexOf(".");
  if (i < 0) return false;
  const body = raw.slice(0, i);
  const [exp, ep] = body.split(".");
  return same(sign(body), raw.slice(i + 1)) && Number(exp) > Date.now() && ep === epoch();
}

export async function currentJudgePass(): Promise<string | null> {
  const raw = (await cookies()).get(JUDGE_COOKIE)?.value;
  return validPass(raw) ? raw : null;
}
export async function hasJudgePass() {
  return (await currentJudgePass()) !== null;
}

const bind = (pass: string) => createHash("sha256").update(pass).digest("base64url").slice(0, 22);
const used = new Map<string, number>();

/** A ticket for one account, valid for two minutes, usable once, and only with the pass that requested it. */
export function makeTicket(email: string, pass: string) {
  const exp = Date.now() + TICKET_SECONDS * 1000;
  const nonce = randomBytes(9).toString("base64url");
  const body = `${Buffer.from(email).toString("base64url")}.${exp}.${nonce}.${bind(pass)}`;
  return `${body}.${sign("t." + body)}`;
}

/** Returns the account e-mail for a valid, unused ticket; null otherwise. Marks it used. */
export function consumeTicket(ticket: string, pass: string): string | null {
  const i = ticket.lastIndexOf(".");
  if (i < 0 || !judgeEnabled()) return null;
  const body = ticket.slice(0, i);
  if (!same(sign("t." + body), ticket.slice(i + 1))) return null;
  const [em, exp, nonce, b] = body.split(".");
  if (!em || Number(exp) < Date.now() || b !== bind(pass) || used.has(nonce)) return null;
  const now = Date.now();
  for (const [k, v] of used) if (v < now) used.delete(k);
  used.set(nonce, Number(exp));
  return Buffer.from(em, "base64url").toString();
}
