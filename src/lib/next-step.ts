// The next sensible step for each role, from the case's status and the committee voting state. Rule-based guidance, not a decision.
import type { VotingState } from "@/lib/committee-rules";
type Bi = readonly [string, string];

export function nextStep(i: {
  role: "ADMIN" | "RESEARCHER" | "COMMITTEE_MEMBER";
  status: string;
  overdueRequests?: number;
  answeredRequests?: number;
  openRequests?: number;
  returned?: boolean;
  risk?: "high" | "medium" | "low";
  declaration?: string | null; // committee member's own declaration
  voted?: boolean;
  voting?: VotingState;
}): Bi {
  const s = i.status;
  if (i.role === "ADMIN") {
    if (s === "SUBMITTED") return ["ابدأ الفرز: راجع اكتمال البيانات والاختصاص.", "Start screening: check completeness and scope."];
    if (s === "UNDER_REVIEW") return ["أسند الشكوى إلى باحث (راجع الترشيح المعروض).", "Assign a researcher (see the recommendation shown)."];
    if (["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(s)) {
      if (i.risk === "high") return ["الخطر مرتفع: تواصل مع الباحث أو فكّر في إعادة الإسناد.", "Risk is high: contact the researcher or consider reassigning."];
      if (i.overdueRequests) return ["تابع طلب الإفادة المتأخر مع الجهة المعنية.", "Follow up the overdue response request with the party."];
      return ["لا إجراء مطلوب منك الآن؛ الدراسة جارية.", "Nothing needed from you now; the study is in progress."];
    }
    if (s === "COMMITTEE_REVIEW") return ["بانتظار اللجنة؛ تابع اكتمال النصاب.", "Waiting for the committee; watch the quorum."];
    if (s === "DECISION_ISSUED") return ["أحِل القرار إلى التنفيذ أو أغلقه إن كان بالرفض.", "Send the decision for implementation, or close it if dismissed."];
    if (s === "PENDING_IMPLEMENTATION") return ["تابع مقدم الخدمة حتى يرفع بلاغ التنفيذ.", "Follow the provider until it reports implementation."];
    if (s === "IMPLEMENTATION_REPORTED") return ["بانتظار تحقق الباحث من أدلة التنفيذ.", "Waiting for the researcher to verify the evidence."];
    if (s === "RESOLVED") return ["أغلق الشكوى وأبلغ المستفيد.", "Close the complaint and notify the beneficiary."];
    return ["لا إجراء مطلوب.", "No action needed."];
  }
  if (i.role === "RESEARCHER") {
    if (i.returned && ["ASSIGNED", "UNDER_INVESTIGATION"].includes(s)) return ["عالج سبب إعادة اللجنة ثم ارفع الدراسة مجدداً.", "Address the committee's reason, then resubmit the study."];
    if (s === "ASSIGNED") return ["ابدأ الدراسة.", "Start the study."];
    if (s === "UNDER_INVESTIGATION") return i.answeredRequests && !i.openRequests ? ["وردت الإفادات: سجّل النتائج وارفع الدراسة إلى اللجنة.", "Responses are in: write the findings and submit to the committee."] : ["اطلب الإفادات اللازمة أو راجع الأدلة ثم سجّل النتائج.", "Request the needed responses or review the evidence, then write the findings."];
    if (s === "AWAITING_CLARIFICATION") return i.overdueRequests ? ["لديك طلب متأخر: ذكّر الجهة أو ألغِه إن لم يعد لازماً.", "A request is overdue: remind the party or cancel it if no longer needed."] : ["بانتظار الإفادات؛ تابع المواعيد.", "Waiting for responses; watch the due dates."];
    if (s === "IMPLEMENTATION_REPORTED") return ["تحقق من أدلة التنفيذ: اعتمد أو ارفض مع السبب.", "Check the implementation evidence: verify or reject with a reason."];
    return ["لا إجراء مطلوب منك الآن.", "Nothing needed from you now."];
  }
  if (s !== "COMMITTEE_REVIEW") return ["لا إجراء مطلوب.", "No action needed."];
  if (i.declaration === "RECUSED") return ["تنحّيت عن هذه الشكوى.", "You recused yourself from this complaint."];
  if (i.declaration !== "CLEAR") return ["أقرّ بعدم تعارض المصالح أو تنحَّ لتتمكن من النظر.", "Declare no conflict of interest, or recuse, to proceed."];
  if (!i.voted) return ["اطّلع على الدراسة ثم سجّل صوتك.", "Review the study, then cast your vote."];
  const v = i.voting;
  if (!v) return ["لا إجراء مطلوب.", "No action needed."];
  if (v.state === "need_votes") return [`بانتظار ${v.needed - v.cast} صوت إضافي لاكتمال النصاب.`, `Waiting for ${v.needed - v.cast} more vote(s) to reach the quorum.`];
  if (v.state === "tie") return ["لا أغلبية: عدّل صوتك بعد النقاش أو أعد الشكوى إلى الباحث.", "No majority: change your vote after discussion, or return the case to the researcher."];
  if (v.state === "unreachable") return ["النصاب غير ممكن بعد التنحي: أبلغ المسؤول لإضافة عضو أو خفض النصاب.", "Quorum is impossible after recusals: tell the administrator to add a member or lower the quorum."];
  return ["اكتمل النصاب والأغلبية: أصدر القرار بما يطابق الأغلبية.", "Quorum and majority reached: issue the decision matching the majority."];
}
