// Turns an Analysis (internal codes and counts) into the text shown in one language. Pure and synchronous: choosing
// another language only calls this again with another dictionary, so it never touches the classification, the
// completeness score or the network.
import type { Analysis } from "./analyze";
import { DICTIONARY, type Dict } from "./dictionary";
import type { AnalysisLang } from "@/lib/translate/languages";

export type AnalysisView = {
  D: Dict;
  sector: string | null; category: string | null; subcategory: string | null;
  completeness: number; band: string; bandKey: "high" | "mid" | "low";
  missing: { code: string; label: string; why: string; isDoc: boolean }[];
  warnings: string[]; next: string[]; reasons: string[];
};

const fill = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

export function localizeAnalysis(a: Analysis, lang: AnalysisLang | Dict): AnalysisView {
  const D = typeof lang === "string" ? DICTIONARY[lang] : lang;
  const bandKey = a.completeness >= 75 ? "high" : a.completeness >= 45 ? "mid" : "low";
  const missing = a.missing.map((m) => m.code === "doc" && m.doc
    ? { code: m.key, label: `${D.ui.docPrefix}: ${D.doc[m.doc]}`, why: D.ui.nextDocs, isDoc: true }
    : { code: m.key, label: D.missing[m.code as keyof Dict["missing"]]?.label ?? m.en, why: D.missing[m.code as keyof Dict["missing"]]?.why ?? "", isDoc: false });
  const warnings = a.sensitive.map((s) => D.sensitive[s.kind as keyof Dict["sensitive"]] ?? s.en);
  const next: string[] = [];
  if (a.missing.some((m) => m.code !== "doc")) next.push(D.ui.nextAdd);
  if (a.missing.some((m) => m.code === "doc")) next.push(D.ui.nextDocs);
  if (a.sensitive.length) next.push(D.ui.nextRemove);
  next.push(D.ui.nextReview);
  const reasons: string[] = [];
  const e = a.explain;
  if (e && a.sector) reasons.push(fill(D.ui.reasonSector, { w: e.sectorWords.slice(0, 3).join(", "), x: D.sector[a.sector.code] }) + (e.sectorTied ? ` ${D.ui.tie}` : ""));
  if (e && a.category) reasons.push(fill(D.ui.reasonCategory, { w: e.categoryWords.slice(0, 3).join(", "), x: D.category[a.category.code] }) + (e.categoryTied ? ` ${D.ui.tie}` : ""));
  if (a.subcategory) reasons.push(fill(D.ui.reasonSub, { x: D.sub[a.subcategory.code] }));
  if (e) reasons.push(fill(D.ui.reasonScore, { n: e.completeness }));
  return {
    D, sector: a.sector ? D.sector[a.sector.code] : null, category: a.category ? D.category[a.category.code] : null, subcategory: a.subcategory ? D.sub[a.subcategory.code] : null,
    completeness: a.completeness, band: D.ui[bandKey === "high" ? "bandHigh" : bandKey === "mid" ? "bandMid" : "bandLow"], bandKey, missing, warnings, next, reasons,
  };
}
