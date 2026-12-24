// Rule-based SLA breach risk. NOT a predictive model: it compares the time left with the typical time this provider
// took before, and with how loaded the researcher is, and says which factors it used. Few past cases means it says so.
type Bi = readonly [string, string];
export const MIN_HISTORY = 3;
export type RiskLevel = "high" | "medium" | "low";
export type Risk = { level: RiskLevel; score: number; factors: Bi[]; limited: boolean; remainingDays: number };

export function assessRisk(i: {
  startedAt: Date; dueAt: Date; now?: Date;
  /** Past answered requests of the party that must act (days taken each), if the next step depends on them. */
  history?: { n: number; avgDays: number | null } | null;
  researcher?: { active: number; average: number } | null;
}): Risk {
  const now = i.now ?? new Date();
  const DAY = 86_400_000;
  const remainingDays = (i.dueAt.getTime() - now.getTime()) / DAY;
  const windowDays = Math.max(1, (i.dueAt.getTime() - i.startedAt.getTime()) / DAY);
  const usedShare = Math.min(1.5, Math.max(0, 1 - remainingDays / windowDays));
  const factors: Bi[] = [];
  let score = 0;
  let limited = false;
  const r1 = (n: number) => String(Math.round(n * 10) / 10);

  if (remainingDays < 0) { score += 4; factors.push([`تجاوزت المهلة بـ ${r1(-remainingDays)} يوم.`, `Past the deadline by ${r1(-remainingDays)} day(s).`]); }
  else {
    if (remainingDays <= 1) { score += 2; factors.push([`المتبقي ${r1(remainingDays)} يوم فقط.`, `Only ${r1(remainingDays)} day(s) left.`]); }
    else if (usedShare >= 0.75) { score += 1; factors.push([`استُهلك ${Math.round(usedShare * 100)}٪ من المدة (المتبقي ${r1(remainingDays)} يوم).`, `${Math.round(usedShare * 100)}% of the time is used (${r1(remainingDays)} day(s) left).`]); }
    else factors.push([`المتبقي ${r1(remainingDays)} يوم من ${r1(windowDays)}.`, `${r1(remainingDays)} of ${r1(windowDays)} day(s) left.`]);
  }

  if (i.history) {
    if (i.history.n >= MIN_HISTORY && i.history.avgDays != null) {
      if (remainingDays >= 0 && i.history.avgDays > remainingDays) { score += 2; factors.push([`متوسط ردّ هذه الجهة ${r1(i.history.avgDays)} يوم (من ${i.history.n} حالات) وهو أطول من المتبقي.`, `This party usually takes ${r1(i.history.avgDays)} day(s) (from ${i.history.n} cases), longer than what is left.`]); }
      else factors.push([`متوسط ردّ هذه الجهة ${r1(i.history.avgDays)} يوم (من ${i.history.n} حالات)، ضمن المتبقي.`, `This party usually takes ${r1(i.history.avgDays)} day(s) (from ${i.history.n} cases), within what is left.`]);
    } else { limited = true; factors.push([`لا يكفي السجل السابق (${i.history.n} من ${MIN_HISTORY} حالات) لتقدير سرعة هذه الجهة، فلم يُحتسب.`, `Not enough history (${i.history.n} of ${MIN_HISTORY} cases) to judge this party's speed, so it was not counted.`]); }
  }

  if (i.researcher) {
    const { active, average } = i.researcher;
    if (average > 0 && active >= average * 1.5 && active - average >= 2) { score += 1; factors.push([`لدى الباحث ${active} شكاوى نشطة مقابل متوسط ${r1(average)}.`, `The researcher has ${active} active complaints against an average of ${r1(average)}.`]); }
    else factors.push([`حمل الباحث ${active} شكاوى نشطة (المتوسط ${r1(average)}).`, `Researcher load is ${active} active complaints (average ${r1(average)}).`]);
  }
  return { level: score >= 3 ? "high" : score >= 1 ? "medium" : "low", score, factors, limited, remainingDays };
}
