import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { getAdminDashboard, executiveInsights, providerPerformance } from "./analytics";
import { fmtDateTime, fmtNumber } from "@/lib/format";
import { SECTOR_LABELS, type Sector } from "@/lib/constants";

export const reportPeriods = { all: "كل الفترات", "30": "آخر 30 يومًا", "90": "آخر 90 يومًا", "365": "آخر سنة" } as const;
export type ReportPeriod = keyof typeof reportPeriods;
export const reportTitle = "تقرير أداء الشكاوى ومقدمي الخدمات";

export async function reportData(period: ReportPeriod, custom?: { from?: string; to?: string }) {
  const now = new Date();
  const range = custom && (custom.from || custom.to)
    ? { from: custom.from ? new Date(custom.from) : undefined, to: custom.to ? new Date(custom.to) : undefined }
    : period === "all" ? {} : { from: new Date(now.getTime() - Number(period) * 86400000) };
  const [totals, insights, providers] = await Promise.all([getAdminDashboard(range), executiveInsights(range, now), providerPerformance(range)]);
  const pct = (n: number | null) => n === null ? "—" : `${fmtNumber(n * 100, 1)}٪`;
  return {
    date: fmtDateTime(now),
    period: custom && (custom.from || custom.to) ? `من ${custom.from ?? "البداية"} إلى ${custom.to ?? "اليوم"}` : reportPeriods[period],
    filters: "حسب تاريخ تقديم الشكوى · جميع القطاعات ومقدمي الخدمات",
    kpis: [
      ["إجمالي الشكاوى", totals.total], ["الشكاوى المغلقة", totals.closed],
      ["متوسط مدة المعالجة (يوم)", totals.avgResolutionDays === null ? "—" : Number(totals.avgResolutionDays.toFixed(1))],
      ["الالتزام بمهلة الإفادة", pct(insights.requestSla)], ["التحقق من تنفيذ القرارات", pct(insights.implementationRate)],
      ["رضا المستفيد من 5", insights.satisfaction === null ? "—" : Number(insights.satisfaction.toFixed(1))],
    ] as [string, string | number][],
    columns: ["مقدم الخدمة", "القطاع", "الشكاوى", "القرارات", "طلبات الإفادة", "الإفادات المتأخرة", "التنفيذ المتأخر"],
    rows: providers.map((p) => [p.name, SECTOR_LABELS[p.sector as Sector] ?? p.sector, p.complaints, p.decisions, p.requests, p.lateResponses, p.overdueImpl]),
  };
}

type Data = Awaited<ReturnType<typeof reportData>>;
const green = "0B5D45";

export async function exportExcel(report: Data) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Ensaf | إنصاف";
  const sheet = workbook.addWorksheet("أداء الشكاوى", { views: [{ rightToLeft: true }] });
  [34, 24, 13, 13, 16, 18, 18].forEach((width, i) => { sheet.getColumn(i + 1).width = width; });
  sheet.mergeCells("A1:G1");
  const title = sheet.getCell("A1");
  title.value = `     إنصاف — ${reportTitle}`;
  const logo = await readFile(path.join(process.cwd(), "public/ensaf-mark.png"));
  const image = workbook.addImage({ base64: `data:image/png;base64,${logo.toString("base64")}`, extension: "png" });
  sheet.addImage(image, { tl: { col: 0.03, row: 0.08 }, ext: { width: 35, height: 35 } });
  title.font = { color: { argb: "FFFFFFFF" }, size: 17, bold: true };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${green}` } };
  sheet.getRow(1).height = 33;
  sheet.addRow(["الفترة", report.period]);
  sheet.addRow(["تاريخ الإنشاء", report.date]);
  sheet.addRow(["عوامل التصفية", report.filters]);
  sheet.addRow([]);
  for (const row of report.kpis) sheet.addRow(row);
  sheet.addRow([]);
  const heading = sheet.addRow(report.columns);
  heading.font = { bold: true, color: { argb: `FF${green}` } };
  heading.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5F1EA" } };
  for (const row of report.rows) sheet.addRow(row);
  sheet.eachRow((row) => row.eachCell((cell) => { cell.alignment = { horizontal: "right", readingOrder: "rtl", vertical: "middle" }; }));
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}

const escape = (value: string | number) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
let pdfBusy = false;

export async function exportPdf(report: Data) {
  if (pdfBusy) return null;
  pdfBusy = true;
  try {
    const assets = path.join(process.cwd(), "docs/assets");
    const [fontCss, svg] = await Promise.all([readFile(path.join(assets, "fonts.css"), "utf8"), readFile(path.join(process.cwd(), "src/app/icon.svg"), "utf8")]);
    const regular = fontCss.split("\n").filter((line) => line.includes("font-weight:400"));
    const faces = await Promise.all(regular.map(async (line) => {
      const name = /url\(fonts\/([a-f0-9.-]+\.woff2)\)/.exec(line)?.[1];
      if (!name) return "";
      const font = await readFile(path.join(assets, "fonts", name));
      return line.replace(`fonts/${name}`, `data:font/woff2;base64,${font.toString("base64")}`);
    }));
    // The project keeps its browser in .playwright-browsers (as scripts/build-docs.mjs does); use it
    // unless the environment names another place.
    process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.join(process.cwd(), ".playwright-browsers");
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true, timeout: 12000 });
    try {
      const page = await browser.newPage();
      await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
        ${faces.join("\n")} @page{size:A4 landscape;margin:13mm} body{font:12px "IBM Plex Sans Arabic",sans-serif;color:#172821}
        header{border-bottom:2px solid #${green};padding-bottom:9px} svg{width:36px;height:36px;vertical-align:middle}
        h1{font-size:22px;margin:6px 0} p{margin:4px 0} dl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
        dl div{background:#eef6f2;padding:6px 9px} dd{margin:0;font-weight:bold}
        table{border-collapse:collapse;width:100%;margin-top:12px} th,td{text-align:right;padding:7px;border-bottom:1px solid #d6e5dc}
        th{background:#e5f1ea;color:#${green}} tr{break-inside:avoid}
      </style><header>${svg} إنصاف<h1>${reportTitle}</h1><p>${escape(report.period)} · ${escape(report.filters)}</p><p>أُنشئ في ${escape(report.date)}</p></header>
      <dl>${report.kpis.map(([k, v]) => `<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join("")}</dl>
      <table><thead><tr>${report.columns.map((column) => `<th>${escape(column)}</th>`).join("")}</tr></thead>
      <tbody>${report.rows.map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></html>`);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      return new Uint8Array(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
    } finally { await browser.close(); }
  } finally { pdfBusy = false; }
}
