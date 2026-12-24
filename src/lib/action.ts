import { ZodError } from "zod";
import { AuthError } from "@/server/auth/guards";
import { DomainError } from "@/server/workflow/engine";
import { V } from "./i18n/messages";

export type ActionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string | undefined>;
  message?: string;
  redirectTo?: string;
  /** echo of submitted values to keep the form filled after an error */
  values?: Record<string, string>;
};

export const initialState: ActionState = {};

export function zodFieldErrors(e: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "_");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

export function formValues(fd: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  fd.forEach((val, key) => {
    if (typeof val === "string" && !key.startsWith("$") && !/password|code/i.test(key)) v[key] = val;
  });
  return v;
}

/** Wraps a server action body: converts known errors into messages (bilingual tokens, see lib/i18n/messages). */
export async function runAction(fd: FormData, fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (e) {
    const values = formValues(fd);
    if (e instanceof ZodError) return { error: V.fixFields(), fieldErrors: zodFieldErrors(e), values };
    if (e instanceof AuthError || e instanceof DomainError) return { error: e.message, values };
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_")) throw e;
    console.error(e);
    return { error: V.unexpected(), values };
  }
}
