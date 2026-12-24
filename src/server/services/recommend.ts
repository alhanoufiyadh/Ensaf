import "server-only";
import { db } from "@/lib/db";
import { OPEN_STATUSES } from "@/server/workflow/transitions";

/*
 * Assignment recommendation — transparent, rule-based (NOT artificial intelligence).
 *   score = 3 × (researcher specialises in the complaint's category)
 *         − 1 × (active cases currently assigned)
 *         − 0.5 × (overdue information requests the researcher sent)
 * Highest score is recommended; ties → fewer active cases → alphabetical.
 * The manager always makes the final choice (BR: decision stays with the authorised administrator).
 */
export const RECOMMENDATION_RULE = "3 × التخصص في تصنيف الشكوى − 1 × عدد الشكاوى النشطة − 0.5 × طلبات الإفادة المتأخرة";
export const RECOMMENDATION_RULE_EN = "3 × specialises in the complaint's category − 1 × active complaints − 0.5 × overdue response requests";

export async function recommendResearchers(categoryId: number, locale: "ar" | "en" = "ar") {
  const name = (x: { nameAr: string; nameEn?: string | null } | null | undefined) => (x ? (locale === "en" && x.nameEn ? x.nameEn : x.nameAr) : "");
  const now = new Date();
  const rs = await db.user.findMany({
    where: { role: "RESEARCHER", isActive: true, teamId: { not: null } },
    include: {
      team: true,
      specializations: { include: { category: true } },
      _count: { select: { complaintsAssigned: { where: { status: { in: OPEN_STATUSES } } }, infoRequestsSent: { where: { status: "OPEN", dueDate: { lt: now } } } } },
    },
  });
  const scored = rs.map((r) => {
    const specialist = r.specializations.some((s) => s.categoryId === categoryId);
    const active = r._count.complaintsAssigned;
    const overdue = r._count.infoRequestsSent;
    const score = (specialist ? 3 : 0) - active - overdue * 0.5;
    return {
      id: r.id,
      name: r.fullName,
      teamId: r.teamId!,
      teamName: name(r.team),
      specialist,
      specializations: r.specializations.map((s) => name(s.category)),
      active,
      overdue,
      score,
    };
  });
  scored.sort((a, b) => b.score - a.score || a.active - b.active || a.name.localeCompare(b.name, "ar"));
  return { list: scored, recommendedId: scored[0]?.id ?? null };
}
