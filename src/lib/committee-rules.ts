// Training rules for committee voting. They are the platform's own demonstration rules, NOT an official or
// regulatory procedure. Pure functions so every rule can be tested without a database.
import type { Outcome } from "@/lib/constants";

type Bi = readonly [string, string];
export const DECLARATION_STATUSES = ["CLEAR", "RECUSED"] as const;
export type DeclarationStatus = (typeof DECLARATION_STATUSES)[number];

/**
 * Rules:
 *  1. Only members who declared "no conflict" (CLEAR) may see the case, vote, or issue the decision.
 *  2. A recused member's vote is removed and cannot be cast again; recusal cannot be undone.
 *  3. Quorum: at least `quorum` votes from CLEAR members (training default 3, set by the administrator).
 *  4. Majority: one outcome must hold MORE THAN HALF of the votes cast.
 *  5. Tie or no majority (for example 1-1-1 or 2-2): no decision. Members may change votes, or the case is returned to the researcher.
 *  6. The decision outcome must equal the majority outcome.
 *  7. If recusals leave fewer eligible members than the quorum, the decision is blocked until the administrator adds a member or lowers the training quorum.
 */
export type VotingState =
  | { state: "unreachable"; needed: number; cast: number; available: number; majority: null; reason: Bi }
  | { state: "need_votes"; needed: number; cast: number; available: number; majority: null; reason: Bi }
  | { state: "tie"; needed: number; cast: number; available: number; majority: null; reason: Bi }
  | { state: "ready"; needed: number; cast: number; available: number; majority: Outcome; reason: Bi };

export function votingState(input: { quorum: number; activeMembers: number; recused: number; votes: { outcome: string }[] }): VotingState {
  const needed = Math.max(1, Math.floor(input.quorum));
  const available = Math.max(0, input.activeMembers - input.recused);
  const cast = input.votes.length;
  const base = { needed, cast, available };
  if (available < needed) return { ...base, state: "unreachable", majority: null, reason: [`عدد الأعضاء المؤهلين (${available}) أقل من النصاب التدريبي (${needed}). يحتاج الأمر إلى عضو إضافي أو خفض النصاب من إعدادات الإنذار المبكر.`, `Eligible members (${available}) are fewer than the training quorum (${needed}). An extra member is needed, or lower the quorum in Early Warning settings.`] };
  if (cast < needed) return { ...base, state: "need_votes", majority: null, reason: [`صوّت ${cast} من ${needed} أصوات لازمة للنصاب.`, `${cast} of ${needed} votes needed for the quorum have been cast.`] };
  const counts = new Map<string, number>();
  input.votes.forEach((v) => counts.set(v.outcome, (counts.get(v.outcome) ?? 0) + 1));
  const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (n * 2 > cast) return { ...base, state: "ready", majority: top as Outcome, reason: [`اكتمل النصاب والأغلبية لصالح هذا الاتجاه (${n} من ${cast}).`, `Quorum met; majority of ${n} out of ${cast}.`] };
  return { ...base, state: "tie", majority: null, reason: [`لا أغلبية (أكثر من النصف) بين ${cast} أصوات. يمكن للأعضاء تعديل أصواتهم أو إعادة الشكوى إلى الباحث.`, `No majority (more than half) among ${cast} votes. Members may change votes, or the case can go back to the researcher.`] };
}
