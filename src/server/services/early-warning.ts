import "server-only";
import { db } from "@/lib/db";
import { DAY_MS } from "@/lib/format";
import { STUDY_SLA_DAYS } from "@/lib/constants";
import { THRESHOLD_SETTING_KEY, parseThresholds, type Thresholds } from "@/lib/early-warning-config";
import { providerPerformance, researcherWorkload } from "@/server/services/analytics";

type Bi = readonly [string, string];
export type Severity = "high" | "medium" | "low";
export type Alert = { id: string; severity: Severity; title: Bi; why: Bi; action: Bi; href: string; count: number };
const RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
const OPEN_STUDY = ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"];

export async function getThresholds(): Promise<Thresholds> {
  const row = await db.appSetting.findUnique({ where: { key: THRESHOLD_SETTING_KEY } });
  return parseThresholds(row?.value);
}

/** Every alert is computed from live records at request time. Nothing is stored or predicted. */
export async function earlyWarnings(th?: Thresholds, now = new Date()): Promise<Alert[]> {
  const T = th ?? (await getThresholds());
  const soonEnd = new Date(now.getTime() + T.soonDays * DAY_MS);
  const d30 = new Date(now.getTime() - 30 * DAY_MS);
  const d60 = new Date(now.getTime() - 60 * DAY_MS);
  const alerts: Alert[] = [];
  const add = (a: Alert | null) => { if (a && a.count > 0) alerts.push(a); };

  const [reqSoon, reqLate, implSoon, implLate, studyRows, recent, previous, idleDecisions, providers, workload, providerNames, categoryNames] = await Promise.all([
    db.complaint.count({ where: { infoRequests: { some: { status: "OPEN", dueDate: { gte: now, lte: soonEnd } } } } }),
    db.complaint.count({ where: { infoRequests: { some: { status: "OPEN", dueDate: { lt: now } } } } }),
    db.complaint.count({ where: { status: "PENDING_IMPLEMENTATION", implementationDueDate: { gte: now, lte: soonEnd } } }),
    db.complaint.count({ where: { status: "PENDING_IMPLEMENTATION", implementationDueDate: { lt: now } } }),
    db.complaint.findMany({ where: { status: { in: OPEN_STUDY } }, select: { id: true, submittedAt: true, assignments: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } } }),
    db.complaint.findMany({ where: { submittedAt: { gte: d30 } }, select: { providerId: true, categoryId: true } }),
    db.complaint.groupBy({ by: ["providerId"], where: { submittedAt: { gte: d60, lt: d30 } }, _count: { _all: true } }),
    db.complaint.findMany({ where: { status: "DECISION_ISSUED", updatedAt: { lt: new Date(now.getTime() - T.decisionIdleDays * DAY_MS) } }, select: { id: true } }),
    providerPerformance({}),
    researcherWorkload(),
    db.serviceProvider.findMany({ select: { id: true, nameAr: true, nameEn: true } }),
    db.complaintCategory.findMany({ select: { id: true, nameAr: true, nameEn: true } }),
  ]);
  const pName = (id: number): Bi => { const p = providerNames.find((x) => x.id === id); return [p?.nameAr ?? "—", p?.nameEn ?? p?.nameAr ?? "—"]; };
  const cName = (id: number): Bi => { const c = categoryNames.find((x) => x.id === id); return [c?.nameAr ?? "—", c?.nameEn ?? c?.nameAr ?? "—"]; };
  const from30 = d30.toISOString().slice(0, 10);

  // 1-2. Deadlines that are close or already missed (fields stored on the records themselves).
  add({ id: "req-late", severity: "high", count: reqLate, title: [`${reqLate} شكوى بطلب إفادة متأخر`, `${reqLate} complaint(s) with an overdue response request`], why: ["موعد الرد على هذه الطلبات المفتوحة انقضى.", "The due date of these open requests has passed."], action: ["تواصل مع الجهة المطلوب منها أو مدّد المهلة بقرار مسجل.", "Contact the party or extend the deadline with a recorded reason."], href: "/admin/complaints?tab=all&overdue=requests" });
  add({ id: "impl-late", severity: "high", count: implLate, title: [`${implLate} قرار تنفيذه متأخر`, `${implLate} decision(s) with overdue implementation`], why: ["انقضى موعد تنفيذ القرار ولم يُرفع تقرير تنفيذ.", "The implementation date passed without a report."], action: ["خاطب مقدم الخدمة وحدد موعداً ملزماً للتنفيذ.", "Contact the provider and set a binding date."], href: "/admin/complaints?tab=all&overdue=impl" });
  add({ id: "req-soon", severity: "medium", count: reqSoon, title: [`${reqSoon} شكوى بطلب إفادة يقترب موعده`, `${reqSoon} complaint(s) with a response request due soon`], why: [`موعدها خلال ${T.soonDays} يوم أو أقل (الحد قابل للتعديل).`, `Due within ${T.soonDays} day(s) (threshold is configurable).`], action: ["ذكّر الجهة قبل انتهاء المهلة.", "Send a reminder before the deadline."], href: `/admin/complaints?tab=all&soon=${T.soonDays}&soonKind=requests` });
  add({ id: "impl-soon", severity: "low", count: implSoon, title: [`${implSoon} تنفيذ قرار يقترب موعده`, `${implSoon} implementation(s) due soon`], why: [`موعد التنفيذ خلال ${T.soonDays} يوم أو أقل.`, `Implementation due within ${T.soonDays} day(s).`], action: ["تأكد من جاهزية مقدم الخدمة للتنفيذ.", "Confirm the provider is ready."], href: `/admin/complaints?tab=all&soon=${T.soonDays}&soonKind=impl` });

  // 3. Study target (internal training target of STUDY_SLA_DAYS from the latest assignment).
  const lateStudy = studyRows.filter((c) => (c.assignments[0]?.createdAt ?? c.submittedAt).getTime() + STUDY_SLA_DAYS * DAY_MS < now.getTime());
  const soonStudy = studyRows.filter((c) => { const due = (c.assignments[0]?.createdAt ?? c.submittedAt).getTime() + STUDY_SLA_DAYS * DAY_MS; return due >= now.getTime() && due <= soonEnd.getTime(); });
  add({ id: "study-late", severity: "high", count: lateStudy.length, title: [`${lateStudy.length} دراسة تجاوزت الهدف الداخلي`, `${lateStudy.length} stud${lateStudy.length === 1 ? "y" : "ies"} past the internal target`], why: [`مرّ أكثر من ${STUDY_SLA_DAYS} يوماً على الإسناد (هدف تدريبي داخلي وليس مهلة نظامية).`, `More than ${STUDY_SLA_DAYS} days since assignment (an internal training target, not a legal deadline).`], action: ["اسأل الباحث عن العائق وأعد الإسناد إن لزم.", "Ask the researcher what blocks it and reassign if needed."], href: `/admin/complaints?tab=all&ids=${lateStudy.slice(0, 60).map((c) => c.id).join(",")}` });
  add({ id: "study-soon", severity: "medium", count: soonStudy.length, title: [`${soonStudy.length} دراسة تقترب من الهدف الداخلي`, `${soonStudy.length} stud${soonStudy.length === 1 ? "y" : "ies"} nearing the internal target`], why: [`يبقى ${T.soonDays} يوم أو أقل على هدف ${STUDY_SLA_DAYS} يوماً.`, `${T.soonDays} day(s) or fewer remain of the ${STUDY_SLA_DAYS}-day target.`], action: ["راجع تقدم الدراسة مع الباحث.", "Check progress with the researcher."], href: `/admin/complaints?tab=all&ids=${soonStudy.slice(0, 60).map((c) => c.id).join(",")}` });

  // 4. Provider volume: last 30 days against the 30 days before.
  const byProv = new Map<number, number>();
  recent.forEach((c) => byProv.set(c.providerId, (byProv.get(c.providerId) ?? 0) + 1));
  for (const [pid, n] of byProv) {
    const prev = previous.find((p) => p.providerId === pid)?._count._all ?? 0;
    if (n >= T.spikeMin && n >= Math.max(prev, 1) * T.spikeFactor) {
      const [ar, en] = pName(pid);
      add({ id: `spike-${pid}`, severity: n >= T.spikeMin * 2 ? "high" : "medium", count: n, title: [`ارتفاع شكاوى ${ar}`, `Rising complaints about ${en}`], why: [`${n} شكوى خلال 30 يوماً مقابل ${prev} في الـ 30 يوماً السابقة (الحد ${T.spikeMin} ومعامل ${T.spikeFactor}).`, `${n} complaints in 30 days versus ${prev} in the 30 days before (minimum ${T.spikeMin}, factor ${T.spikeFactor}).`], action: ["راجع الشكاوى بحثاً عن سبب مشترك وناقش مقدم الخدمة.", "Review them for a common cause and raise it with the provider."], href: `/admin/complaints?tab=all&provider=${pid}&from=${from30}` });
    }
  }
  // 5. Recurring complaints: same provider + category within 30 days.
  const combos = new Map<string, number>();
  recent.forEach((c) => { const k = `${c.providerId}:${c.categoryId}`; combos.set(k, (combos.get(k) ?? 0) + 1); });
  for (const [k, n] of combos) {
    if (n < T.recurringMin) continue;
    const [pid, cid] = k.split(":").map(Number);
    add({ id: `recurring-${k}`, severity: n >= T.recurringMin * 2 ? "high" : "medium", count: n, title: [`شكاوى متكررة: ${cName(cid)[0]} عند ${pName(pid)[0]}`, `Recurring: ${cName(cid)[1]} at ${pName(pid)[1]}`], why: [`${n} شكاوى بنفس المزود والتصنيف خلال 30 يوماً (الحد ${T.recurringMin}).`, `${n} complaints with the same provider and category in 30 days (minimum ${T.recurringMin}).`], action: ["ادرسها كمجموعة واطلب من مقدم الخدمة معالجة السبب الجذري.", "Study them together and ask the provider to address the root cause."], href: `/admin/complaints?tab=all&provider=${pid}&category=${cid}&from=${from30}` });
  }
  // 6. Uneven researcher workload.
  if (workload.length >= 2) {
    const sorted = [...workload].sort((a, b) => b.active - a.active);
    const hi = sorted[0], lo = sorted[sorted.length - 1];
    if (hi.active - lo.active >= T.workloadSpread) add({ id: "workload", severity: "medium", count: hi.active - lo.active, title: ["توزيع غير متوازن بين الباحثين", "Uneven workload between researchers"], why: [`${hi.name} لديه ${hi.active} حالات نشطة و${lo.name} ${lo.active} (الفرق ${hi.active - lo.active}، الحد ${T.workloadSpread}).`, `${hi.nameEn} has ${hi.active} active cases and ${lo.nameEn} ${lo.active} (gap ${hi.active - lo.active}, threshold ${T.workloadSpread}).`], action: ["أعد إسناد حالة جديدة أو حالة لم تبدأ إلى الأقل حملاً.", "Route new or not-yet-started cases to the lighter researcher."], href: `/admin/workload` });
  }
  // 7. Decisions issued but not moved to implementation.
  add({ id: "idle-decisions", severity: "medium", count: idleDecisions.length, title: [`${idleDecisions.length} قرار لم يُحل للتنفيذ`, `${idleDecisions.length} decision(s) not yet sent for implementation`], why: [`صدرت منذ أكثر من ${T.decisionIdleDays} أيام دون إحالة (الحد قابل للتعديل).`, `Issued more than ${T.decisionIdleDays} day(s) ago and not sent on (threshold is configurable).`], action: ["أحِل القرار لمقدم الخدمة وحدد موعد التنفيذ.", "Send the decision to the provider and set the implementation date."], href: `/admin/complaints?tab=all&ids=${idleDecisions.slice(0, 60).map((c) => c.id).join(",")}` });
  // 8. Providers with consistently late responses or missed implementations.
  for (const p of providers) {
    if (p.requests >= T.poorMinCases && (p.lateResponses / p.requests) * 100 >= T.poorLateRate)
      add({ id: `poor-${p.id}`, severity: "medium", count: p.lateResponses, title: [`تأخر متكرر في ردود ${p.name}`, `Consistently late responses from ${p.nameEn}`], why: [`${p.lateResponses} من ${p.requests} طلب إفادة متأخرة (${Math.round((p.lateResponses / p.requests) * 100)}٪، الحد ${T.poorLateRate}٪).`, `${p.lateResponses} of ${p.requests} response requests late (${Math.round((p.lateResponses / p.requests) * 100)}%, threshold ${T.poorLateRate}%).`], action: ["افتح الشكاوى المتأخرة وناقش التزام الجهة بالمهل.", "Open the late cases and discuss deadline compliance with the provider."], href: `/admin/complaints?tab=all&provider=${p.id}&overdue=1` });
  }
  return alerts.sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.count - a.count);
}
