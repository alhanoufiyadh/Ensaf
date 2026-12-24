import "server-only";
import { db, type Tx } from "@/lib/db";
import { THRESHOLD_SETTING_KEY, parseThresholds } from "@/lib/early-warning-config";
import { votingState } from "@/lib/committee-rules";

type Client = Pick<Tx, "user" | "committeeDeclaration" | "committeeVote" | "appSetting">;

/** Current declarations, votes (only from members who declared no conflict) and the resulting voting state. */
export async function committeeState(complaintId: number, client: Client = db as unknown as Client) {
  const [members, declarations, votes, setting] = await Promise.all([
    client.user.findMany({ where: { role: "COMMITTEE_MEMBER", isActive: true }, select: { id: true, fullName: true, fullNameEn: true } }),
    client.committeeDeclaration.findMany({ where: { complaintId } }),
    client.committeeVote.findMany({ where: { complaintId } }),
    client.appSetting.findUnique({ where: { key: THRESHOLD_SETTING_KEY } }),
  ]);
  const quorum = parseThresholds(setting?.value).committeeQuorum;
  const statusOf = (id: number) => declarations.find((d) => d.memberId === id)?.status ?? null;
  const counted = votes.filter((v) => statusOf(v.memberId) === "CLEAR" && members.some((m) => m.id === v.memberId));
  const recused = members.filter((m) => statusOf(m.id) === "RECUSED").length;
  return { members, declarations, votes, counted, quorum, statusOf, state: votingState({ quorum, activeMembers: members.length, recused, votes: counted }) };
}
