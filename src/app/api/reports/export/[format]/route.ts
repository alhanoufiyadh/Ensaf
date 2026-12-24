import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, clientIp } from "@/server/auth/session";
import { audit } from "@/server/services/audit";
import { db } from "@/lib/db";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { reportRange } from "@/lib/period";
import { exportExcel, exportPdf, reportData, reportPeriods, type ReportPeriod } from "@/server/services/report-export";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ format: string }> }) {
  const t = translator((await getPreferences()).locale);
  const text = { "Content-Type": "text/plain; charset=utf-8" };
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return new NextResponse(t("غير مصرح", "Not authorised"), { status: 403, headers: text });
  const { format } = await params;
  if (format !== "xlsx" && format !== "pdf") return new NextResponse(null, { status: 404 });
  const q = request.nextUrl.searchParams;
  const input = q.get("period") ?? "all";
  if (!Object.hasOwn(reportPeriods, input)) return new NextResponse(t("الفترة غير صالحة.", "Invalid period."), { status: 400, headers: text });
  const range = reportRange((k) => q.get(k));
  const data = await reportData(input as ReportPeriod, range.custom ? { from: range.from, to: range.to } : undefined);
  let output: Uint8Array<ArrayBuffer> | null;
  try { output = format === "xlsx" ? await exportExcel(data) : await exportPdf(data); }
  catch (error) {
    console.error("Report export failed", error);
    return new NextResponse(t("تعذّر تجهيز الملف.", "The file could not be prepared."), { status: 503, headers: text });
  }
  if (!output) return new NextResponse(t("جارٍ تجهيز تقرير آخر. حاول مرة أخرى.", "Another report is being prepared. Try again shortly."), { status: 429, headers: text });
  await audit(db, { userId: user.id, action: format === "xlsx" ? "EXPORT_XLSX" : "EXPORT_PDF", entityType: "Report", entityId: "providers", newValue: { period: input, ...range.params, rows: data.rows.length }, ipAddress: await clientIp() });
  return new NextResponse(output, { headers: {
    "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf",
    "Content-Disposition": `attachment; filename="ensaf-report-${new Date().toISOString().slice(0, 10)}.${format}"`,
    "Cache-Control": "private, no-store",
  } });
}
