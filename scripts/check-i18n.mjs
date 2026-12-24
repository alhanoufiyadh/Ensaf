#!/usr/bin/env node
/**
 * Hard-coded text check (both directions).
 *
 * Parses every .ts/.tsx file under src/app and src/components with the TypeScript compiler and reports:
 *   1. Arabic text that is not inside a translation call (t / translate / tr / bi) or a [ar, en] pair.
 *   2. English UI text (JSX text, or user-facing attributes such as label, placeholder, title,
 *      aria-label, description, hint) that is not inside a translation call.
 *   3. Translation calls whose arguments are the wrong way round: Arabic missing from the first
 *      argument, or Arabic inside the English argument.
 *
 * Translation catalogues are skipped, and so are pages that are intentionally single-language
 * (listed in SKIP with the reason). A line can opt out with a trailing `// i18n-ignore` comment.
 *
 * Usage: node scripts/check-i18n.mjs            → exit 1 when anything is found
 *        node scripts/check-i18n.mjs --summary  → counts per file only
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DIRS = ["src/app", "src/components"];
const SKIP = new Map([
  // Print views reproduce the official Arabic record of the decision/complaint.
  ["src/app/print", "official Arabic print record"],
  // Internal design-system reference page for the team, not part of the product.
  ["src/app/design-system", "internal reference page"],
]);
const TRANSLATE_FNS = new Set(["t", "translate", "tr", "bi"]);
const UI_ATTRS = new Set(["label", "placeholder", "title", "aria-label", "description", "hint", "alt", "empty", "pendingText", "submitLabel", "confirmLabel", "emptyText"]);
const ARABIC = /[\u0600-\u06FF]/;
// Two or more Latin letters forming a word; ignores codes like "05XXXXXXXX", units and file types.
const ENGLISH_WORD = /(?<![@.\w])\b(?!PDF\b|JPG\b|PNG\b|DOCX\b|MB\b|KB\b|SMS\b|OTP\b|CSV\b|XLSX\b|ID\b)[A-Za-z]{2,}\b/;

const summary = process.argv.includes("--summary");
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = path.relative(ROOT, full);
    if ([...SKIP.keys()].some((s) => rel.startsWith(s))) continue;
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(tsx?|mts)$/.test(name)) files.push(full);
  }
};
DIRS.forEach((d) => walk(path.join(ROOT, d)));

const findings = [];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lines = text.split("\n");
  const rel = path.relative(ROOT, file);
  /** The literal text of a string or template, without the code inside ${…}. */
  const literalText = (e) =>
    ts.isTemplateExpression(e) ? [e.head.text, ...e.templateSpans.map((s) => s.literal.text)].join(" ") : ts.isStringLiteralLike(e) ? e.text : "";
  const report = (node, kind, value) => {
    const { line } = src.getLineAndCharacterOfPosition(node.getStart(src));
    if (/i18n-ignore/.test(lines[line] ?? "")) return;
    findings.push({ file: rel, line: line + 1, kind, value: value.replace(/\s+/g, " ").trim().slice(0, 70) });
  };

  /** t(), translate(), tr(), bi(), or translator(locale)(…). */
  const isTranslateCall = (n) => {
    const c = n.expression;
    if (ts.isIdentifier(c)) return TRANSLATE_FNS.has(c.text);
    if (ts.isPropertyAccessExpression(c)) return TRANSLATE_FNS.has(c.name.text);
    if (ts.isCallExpression(c) && ts.isIdentifier(c.expression)) return c.expression.text === "translator";
    return false;
  };

  /** Is node an argument of t()/translate()/tr()/bi(), or one half of an [ar, en] tuple? */
  const translated = (node) => {
    for (let n = node.parent; n; n = n.parent) {
      if (ts.isCallExpression(n) && isTranslateCall(n)) return true;
      // { label: "عربي", labelEn: "English" } and { "عربي": "English" } maps.
      if (ts.isPropertyAssignment(n)) {
        const key = n.name.getText(src).replace(/^["']|["']$/g, "");
        if (n.name === node && ts.isStringLiteral(n.initializer) && !ARABIC.test(n.initializer.text)) return true;
        const obj = n.parent;
        if (ts.isObjectLiteralExpression(obj) && obj.properties.some((p) => p.name && p.name.getText(src) === `${key}En`)) return true;
      }
      if (ts.isArrayLiteralExpression(n) && n.elements.length === 2 && n.elements.every((e) => ts.isStringLiteralLike(e) || ts.isTemplateExpression(e))) {
        const [a, b] = n.elements.map((e) => e.getText(src));
        if (ARABIC.test(a) && !ARABIC.test(b)) return true;
      }
      if (ts.isJsxElement(n) || ts.isFunctionLike(n) || ts.isSourceFile(n)) {
        // String inside a JSX expression container still counts if the enclosing call was a translate call; stop at elements.
        if (ts.isJsxElement(n) || ts.isSourceFile(n)) return false;
      }
    }
    return false;
  };

  /** Is the string a technical value (import path, key, class name, URL, enum) rather than UI text? */
  const technical = (node) => {
    const p = node.parent;
    if (!p) return true;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p)) return true;
    if (ts.isLiteralTypeNode(p) || ts.isPropertyAssignment(p) && p.name === node) return true;
    if (ts.isElementAccessExpression(p)) return true;
    if (ts.isJsxAttribute(p)) return !UI_ATTRS.has(p.name.getText(src));
    if (ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent)) return !UI_ATTRS.has(p.parent.name.getText(src));
    if (ts.isPropertyAssignment(p)) return !UI_ATTRS.has(p.name.getText(src)) && !["message", "error", "title", "body"].includes(p.name.getText(src));
    if (ts.isCallExpression(p) || ts.isBinaryExpression(p) || ts.isCaseClause(p) || ts.isSwitchStatement(p)) return true;
    return false;
  };

  const visit = (node) => {
    // Rule 3: argument order of translate calls.
    if (ts.isCallExpression(node) && isTranslateCall(node) && node.arguments.length === 2) {
      const [a0, a1] = node.arguments;
      const lit = (e) => ts.isStringLiteralLike(e) || ts.isTemplateExpression(e);
      const ar = literalText(a0), en = literalText(a1);
      if (lit(a1) && ARABIC.test(en) && !ARABIC.test(ar)) report(node, "pair-reversed", node.getText(src));
      else if (lit(a1) && ARABIC.test(en)) report(node, "arabic-in-english", en);
      else if (lit(a0) && !ARABIC.test(ar) && ENGLISH_WORD.test(ar)) report(node, "english-in-arabic", ar);
    }
    const isText = ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node);
    if (isText) {
      const value = ts.isJsxText(node) ? node.text : literalText(node);
      if (value.trim()) {
        if (/^[\w.+-]+@[\w.-]+$/.test(value.trim())) { /* email example */ }
        else if (ARABIC.test(value) && !translated(node)) report(node, "arabic", value);
        else if (!ARABIC.test(value) && ENGLISH_WORD.test(value) && !translated(node)) {
          const ui = ts.isJsxText(node) || (!technical(node) && (ts.isJsxAttribute(node.parent) || (ts.isJsxExpression(node.parent) && ts.isJsxAttribute(node.parent.parent))));
          if (ui) report(node, "english", value);
        }
      }
      // Template spans are visited too: a nested t() inside ${…} is checked on its own.
    }
    ts.forEachChild(node, visit);
  };
  visit(src);
}

if (summary) {
  const by = {};
  for (const f of findings) by[f.file] = (by[f.file] ?? 0) + 1;
  Object.entries(by).sort((a, b) => b[1] - a[1]).forEach(([f, n]) => console.log(String(n).padStart(4), f));
} else {
  for (const f of findings) console.log(`${f.file}:${f.line}  [${f.kind}]  ${f.value}`);
}
console.log(`\n${findings.length} finding(s) in ${new Set(findings.map((f) => f.file)).size} file(s); ${files.length} files scanned.`);
process.exit(findings.length ? 1 : 0);
