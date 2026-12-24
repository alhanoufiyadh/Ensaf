import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, clientIp } from "@/server/auth/session";
import { providerPerformance } from "@/server/services/analytics";
import { reportRange } from "@/lib/period";
import { toCsv } from "@/lib/csv";
import { audit } from "@/server/services/audit";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels } from "@/lib/i18n/labels";

export async function GET(req: NextRequest) {
  // The file follows the interface language.
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const me = await getCurrentUser();
  if (!me || me.role !== "ADMIN") return new NextResponse(t("غير مصرح", "Not authorised"), { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const q = req.nextUrl.searchParams;
  const range = reportRange((k) => q.get(k));
  const period = range.custom ? `${range.from ?? "start"}_${range.to ?? "today"}` : range.period;
  // Same rows as the table on the reports page: the period or range, and the sector if one is chosen.
  const sector = q.get("sector");
  const rows = (await providerPerformance(range.range)).filter((r) => !sector || r.sector === sector);
  const r1 = (v: number | null) => (v === null ? "" : v.toFixed(1));
  const csv = toCsv(
    ([
      ["مقدم الخدمة", "Service provider"], ["القطاع", "Sector"], ["الشكاوى", "Complaints"], ["القرارات", "Decisions"],
      ["نسبة القرارات لصالح المستفيد %", "Upheld decisions %"], ["طلبات الإفادة", "Response requests"],
      ["متوسط مدة الرد (يوم)", "Average response time (days)"], ["ردود متأخرة", "Late responses"], ["تنفيذ متأخر", "Overdue implementation"],
    ] as [string, string][]).map((h) => t(...h)),
    rows.map((r) => [locale === "en" ? r.nameEn : r.name, L.sector(r.sector), r.complaints, r.decisions, r1(r.upheldRate), r.requests, r1(r.avgResponseDays), r.lateResponses, r.overdueImpl]),
  );
  await audit(db, { userId: me.id, action: "EXPORT_CSV", entityType: "Report", entityId: "providers", newValue: { ...range.params, sector, rows: rows.length }, ipAddress: await clientIp() });
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ensaf-providers-${period}.csv"`, "Cache-Control": "no-store" } });
}
