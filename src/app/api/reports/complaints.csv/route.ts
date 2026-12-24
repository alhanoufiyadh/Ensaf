import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, clientIp } from "@/server/auth/session";
import { listComplaints } from "@/server/services/complaints";
import { ADMIN_TABS } from "@/lib/status-groups";
import { PERIODS } from "@/lib/period";
import { toCsv } from "@/lib/csv";
import { audit } from "@/server/services/audit";
import { fmtDate } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, personName, refName, subjectOf } from "@/lib/i18n/labels";

export async function GET(req: NextRequest) {
  // The file follows the interface language: column headings, statuses, outcomes and reference names.
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const me = await getCurrentUser();
  if (!me || me.role !== "ADMIN") return new NextResponse(t("غير مصرح", "Not authorised"), { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const group = ADMIN_TABS.find((t) => t.key === sp.group) ?? ADMIN_TABS.at(-1)!;
  if (sp.period) {
    if (!PERIODS.some((period) => period.key === sp.period)) {
      return new NextResponse(t("الفترة غير صالحة.", "Invalid period."), { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    // listComplaints applies the period with the same exact cut-off as the dashboard.
  }
  const { rows } = await listComplaints(me, { ...sp, page: "1" }, group.where, 10000);
  const full = await db.complaint.findMany({ where: { id: { in: rows.map((r) => r.id) } }, select: { id: true, closedAt: true, decision: { select: { decisionNo: true, outcome: true } } } });
  const extra = new Map(full.map((f) => [f.id, f]));
  const csv = toCsv(
    ([
      ["الرقم المرجعي", "Reference"], ["الموضوع", "Subject"], ["مقدم الخدمة", "Service provider"], ["التصنيف", "Category"],
      ["الحالة", "Status"], ["تاريخ التقديم", "Submitted"], ["الباحث", "Researcher"], ["الفريق", "Team"],
      ["رقم القرار", "Decision no."], ["نتيجة القرار", "Decision outcome"], ["تاريخ الإغلاق", "Closed"],
    ] as [string, string][]).map((h) => t(...h)),
    rows.map((c) => {
      const x = extra.get(c.id);
      return [c.referenceNo, subjectOf(c, locale), refName(c.provider, locale), refName(c.category, locale), L.status(c.status), fmtDate(c.submittedAt, locale), c.researcher ? personName(c.researcher, locale) : "", c.team ? refName(c.team, locale) : "", x?.decision?.decisionNo, x?.decision ? L.outcome(x.decision.outcome) : "", x?.closedAt ? fmtDate(x.closedAt, locale) : ""];
    }),
  );
  await audit(db, { userId: me.id, action: "EXPORT_CSV", entityType: "Report", entityId: "complaints", newValue: { group: group.key, rows: rows.length, filters: sp }, ipAddress: await clientIp() });
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ensaf-complaints-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
