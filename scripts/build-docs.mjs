// Builds the Arabic PDF deliverables from the Markdown sources in docs/deliverables.
// Everything is local: Markdown → HTML (marked), diagrams (Mermaid, offline), PDF (Playwright Chromium).
// The font is the app's own IBM Plex Sans Arabic, taken from the production build (run `npm run build` first).
// Usage: node scripts/build-docs.mjs [name-filter]
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { marked } from "marked";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.join(ROOT, ".playwright-browsers");
const { chromium } = await import("@playwright/test");

const SRC = path.join(ROOT, "docs/deliverables");
// Private judges edition (never committed): ENSAF_PRIVATE_MASTER=<md outside the repo> ENSAF_PDF_OUT=<private folder>
const PRIVATE_MASTER = process.env.ENSAF_PRIVATE_MASTER;
const OUT = process.env.ENSAF_PDF_OUT ?? path.join(ROOT, "docs/pdf");
const ASSETS = path.join(ROOT, "docs/assets");
mkdirSync(OUT, { recursive: true });
mkdirSync(path.join(ASSETS, "fonts"), { recursive: true });

/* ---- font: reuse the woff2 files Next.js downloaded at build time ---- */
function fontCss() {
  for (const dist of [".next", ".next-e2e"]) {
    const cssDir = path.join(ROOT, dist, "static/css");
    if (!existsSync(cssDir)) continue;
    for (const f of readdirSync(cssDir).filter((n) => n.endsWith(".css"))) {
      const css = readFileSync(path.join(cssDir, f), "utf8");
      const faces = css.match(/@font-face\{[^}]*IBM Plex Sans Arabic[^}]*\}/g)?.filter((x) => !/Fallback/.test(x));
      if (!faces?.length) continue;
      return faces
        .map((face) =>
          face.replace(/url\(\/_next\/static\/media\/([^)]+)\)/g, (_, file) => {
            copyFileSync(path.join(ROOT, dist, "static/media", file), path.join(ASSETS, "fonts", file));
            return `url(fonts/${file})`;
          }),
        )
        .join("\n");
    }
  }
  throw new Error("Font not found: run `npm run build` (or the E2E suite) first.");
}
writeFileSync(path.join(ASSETS, "fonts.css"), fontCss());


/* master file: the per-test listing (English test titles, ~15 pages) is replaced by an Arabic per-file summary; the full listing stays in the individual testing document */
function testSummary() {
  const u = JSON.parse(readFileSync(path.join(ROOT, "docs/testing/unit-results.json"), "utf8"));
  const rows = u.testResults.map((r) => [r.name.split("/tests/")[1] ?? r.name, r.assertionResults.length, r.assertionResults.filter((a) => a.status === "passed").length]).sort((a, b) => a[0].localeCompare(b[0]));
  let t = `ملخص نتائج اختبارات الوحدة والتكامل (Vitest) لكل ملف. القائمة الكاملة بعناوين الاختبارات في وثيقة الاختبارات المنفردة وفي \`docs/testing/unit-results.json\`.\n\n| الملف | عدد الاختبارات | الناجح |\n|---|---|---|\n`;
  for (const [n, c, ok] of rows) t += `| <span dir="ltr">${n}</span> | ${c} | ${ok} |\n`;
  const e = JSON.parse(readFileSync(path.join(ROOT, "docs/testing/e2e-results.json"), "utf8"));
  t += `\nنتيجة اختبارات الواجهة الشاملة (Playwright): ${e.stats.expected} ناجح، ${e.stats.skipped} متجاوز بتصميم، ${e.stats.unexpected} فاشل.\n`;
  return t;
}

/* concise master: pick h2 sections of a document by heading prefix, and summarise the use-case specifications */
function sections(file, prefixes, dir) {
  const lines = readFileSync(path.join(dir, file), "utf8").split("\n"); const out = []; let on = false;
  for (const l of lines) {
    if (/^## /.test(l)) on = prefixes.some((p) => l.slice(3).startsWith(p.trim()));
    else if (/^# /.test(l) || (/^\{\{include/.test(l) && !/data-dictionary/.test(l))) on = false;
    if (on) out.push(l);
  }
  return out.join("\n");
}
function ucSummary(dir) {
  const md = readFileSync(path.join(dir, "02-use-cases.md"), "utf8").split("\n### ").slice(1);
  let t = "| الرمز | حالة الاستخدام | الفاعل | المتطلبات المرتبطة |\n|---|---|---|---|\n";
  for (const b of md) {
    const title = b.split("\n")[0]; const m = title.match(/^(UC-\d+)\s+(.*)$/); if (!m) continue;
    const row = (k) => (b.match(new RegExp("^\\| " + k + " \\| (.*?) \\|$", "m")) ?? [])[1] ?? "";
    t += `| ${m[1]} | ${m[2]} | ${row("الفاعل")} | ${row("المتطلبات")} |\n`;
  }
  return t;
}

/* the diagrams appendix of the concise master: Arabic and English versions of each diagram on the same page */
function diagramPairs(dir) {
  const md = readFileSync(path.join(dir, "15-diagrams-appendix.md"), "utf8").split("\n## ").slice(1); let h = "";
  for (const b of md) {
    const lines = b.split("\n"); const title = lines[0]; const imgs = [...b.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]); if (imgs.length < 2) continue;
    let ratio = 1; try { const bf = readFileSync(path.resolve(dir, imgs[0])); ratio = bf.readUInt32BE(16) / bf.readUInt32BE(20); } catch {}
    h += `<section class="dg dgp"><h2>${title}</h2><div class="lgl">النسخة العربية</div><figure><img src="${imgs[0]}" alt=""></figure></section>\n<section class="dg dgp"><h2>${title}</h2><div class="lgl">English version</div><figure><img src="${imgs[1]}" alt=""></figure></section>\n`;
  }
  return h;
}

/* ---- markdown with includes ---- */
const expand = (md, dir) =>
  md
    .replace(/\{\{sec ([^#}]+)#([^}]+)\}\}/g, (_, f, ps) => expand(sections(f.trim(), ps.split("|"), dir), dir))
    .replace(/\{\{ucsummary\}\}/g, () => ucSummary(dir))
    .replace(/\{\{diagrams\}\}/g, () => diagramPairs(dir))
    .replace(/\{\{include ([^}]+)\}\}/g, (_, f) => f.trim() === "generated/test-results.md" && globalThis.__master ? testSummary() : expand(readFileSync(path.join(dir, f.trim()), "utf8"), dir))
    .replace(/\{\{mermaid ([^}]+)\}\}/g, (_, f) => "```mermaid\n" + readFileSync(path.join(dir, f.trim()), "utf8") + "\n```");

marked.use({
  renderer: {
    code({ text, lang }) {
      if (lang === "mermaid") return `<figure class="diagram"><pre class="mermaid">${text.replace(/</g, "&lt;")}</pre></figure>`;
      return `<pre dir="ltr"><code>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</code></pre>`;
    },
    image({ href, text, title }) {
      // title "crop" = show the top part of a tall full-page capture; "phone" = narrow mobile frame
      let crop = title === "crop";
      if (crop) {
        // only crop captures that are taller than they are wide; landscape ones keep their natural size
        try { const b = readFileSync(path.resolve(SRC, href)); crop = b.readUInt32BE(20) > b.readUInt32BE(16) * 0.9; } catch { crop = false; }
      }
      const cls = crop ? ' class="crop"' : title === "phone" ? ' class="phone"' : "";
      return `<figure class="shot${title === "phone" ? " phone" : ""}"><img src="${href}" alt="${text}"${cls}><figcaption>${text}</figcaption></figure>`;
    },
  },
});

const slug = (s, i) => "h" + i;
function render(md) {
  let html = marked.parse(md);
  const toc = [];
  let i = 0;
  html = html.replace(/<h([123])>(.*?)<\/h\1>/g, (_, lvl, inner) => {
    const id = slug(inner, i++);
    toc.push({ lvl: Number(lvl), text: inner.replace(/<[^>]+>/g, ""), id });
    return `<h${lvl} id="${id}">${inner}</h${lvl}>`;
  });
  // wrap wide tables so they never overflow the page
  html = html.replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, "</table></div>");
  return { html, toc };
}

const CSS = `
@page { size: A4; margin: 20mm 16mm 18mm 16mm; }
* { box-sizing: border-box; }
html { direction: rtl; }
body { font-family: "IBM Plex Sans Arabic", system-ui, sans-serif; color: #1f2421; font-size: 10.5pt; line-height: 1.75; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; padding-top: 18mm; }
.brand { display: flex; align-items: center; gap: 10px; color: #0b5d45; font-weight: 700; font-size: 15pt; }
.brand .mark { width: 34px; height: 34px; display: grid; place-items: center; }
.cover h1 { font-size: 27pt; line-height: 1.35; margin: 0 0 8px; color: #10261d; border: 0; }
.cover .en { direction: ltr; text-align: right; color: #5b6560; font-size: 12pt; letter-spacing: .2px; }
.cover .rule { height: 3px; width: 70px; background: #0b5d45; margin: 22px 0; }
.meta { border-top: 1px solid #d6d0c3; padding-top: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; font-size: 9.5pt; color: #4a524e; }
.meta b { color: #1f2421; font-weight: 600; }
.disclaimer { margin-top: 14px; font-size: 8.5pt; color: #6b736f; }
.toc { page-break-after: always; }
.toc h2 { margin-top: 0; }
.toc ol { list-style: none; padding: 0; margin: 0; }
.toc li .pn { margin-inline-start: auto; color: #0b5d45; font-weight: 600; } .toc li a { flex: 1; } a.pgref { color: #0b5d45; text-decoration: none; font-weight: 600; white-space: nowrap; }
.toc li { display: flex; gap: 8px; padding: 3px 0; border-bottom: 1px dotted #d6d0c3; font-size: 10pt; }
.toc li.l3 { padding-right: 18px; color: #4a524e; font-size: 9.5pt; }
h1 { font-size: 19pt; color: #10261d; margin: 14px 0 6px; page-break-after: avoid; break-after: avoid; } h3 { page-break-after: avoid; break-after: avoid; } h2, h1 { break-after: avoid; }
h2 { font-size: 15pt; color: #0b5d45; margin: 22px 0 8px; padding-bottom: 4px; border-bottom: 1.5px solid #d9e6df; page-break-after: avoid; }
h3 { font-size: 12pt; color: #10261d; margin: 16px 0 6px; page-break-after: avoid; }
h4 { font-size: 10.5pt; margin: 12px 0 4px; page-break-after: avoid; }
p { margin: 5px 0 8px; }
ul, ol { margin: 4px 0 10px; padding-right: 20px; }
li { margin: 2px 0; }
code { font-family: ui-monospace, Menlo, monospace; font-size: 8.6pt; background: #f2efe8; padding: 1px 4px; border-radius: 3px; direction: ltr; unicode-bidi: isolate; }
pre { background: #f7f5f0; border: 1px solid #e4dfd3; border-radius: 6px; padding: 8px 10px; font-size: 8.4pt; line-height: 1.5; white-space: pre-wrap; text-align: left; page-break-inside: avoid; }
pre code { background: none; padding: 0; }
.tbl { margin: 6px 0 12px; }
table { width: 100%; border-collapse: collapse; font-size: 8.8pt; line-height: 1.55; }
th { background: #eef4f1; color: #10261d; font-weight: 600; text-align: right; }
th, td { border: 1px solid #ddd7ca; padding: 4px 6px; vertical-align: top; }
td:first-child, th:first-child { min-width: 24mm; }
tr { page-break-inside: avoid; }
tbody tr:nth-child(even) td { background: #fbfaf7; }
blockquote { margin: 8px 0; padding: 6px 12px; border-right: 3px solid #0b5d45; background: #f3f8f5; color: #2c3b34; }
blockquote p { margin: 2px 0; }
figure { margin: 10px 0 14px; page-break-inside: avoid; }
figure.shot img { display: block; max-width: 100%; max-height: 205mm; margin: 0 auto; border: 1px solid #d6d0c3; border-radius: 4px; }
${PRIVATE_MASTER ? "figure.shot:not(.phone) img{max-height:82mm !important}" : ""}
figure.shot.phone img { max-width: 62mm; max-height: 125mm; object-fit: cover; object-position: top; }
figure.shot img.crop { width: 100%; height: 118mm; max-height: none; object-fit: cover; object-position: top; }
figcaption { text-align: center; font-size: 8.5pt; color: #5b6560; margin-top: 4px; }
figure.diagram { text-align: center; }
figure.diagram svg { max-width: 100% !important; max-height: 232mm; width: auto; height: auto; }
.pb { page-break-before: always; }
.dg { page-break-before: always; } .dg h2 { margin: 0 0 4mm; font-size: 13pt; }
.dpair.row { display: flex; gap: 6mm; justify-content: center; align-items: flex-start; } .dpair.row figure { flex: 1; margin: 0; text-align: center; } .dpair.row img { max-width: 100%; max-height: 222mm; width: auto; height: auto; }
.dpair.col figure { margin: 0 0 3mm; text-align: center; } .dpair.col img { max-width: 100%; max-height: 100mm; width: auto; height: auto; }
.dpair figcaption { font-size: 8.5pt; color: #5b6560; }
.dgp { break-before: page; break-inside: avoid; } .dgp h2 { margin-top: 0; margin-bottom: 1mm; } .lgl { color: #7a5a1c; font-weight: 700; font-size: 11pt; } .dgp figure { text-align: center; margin: 4mm 0 0; } .dgp img { max-width: 100%; max-height: 222mm; width: auto; height: auto; }
.v2030 { break-inside: avoid; background: linear-gradient(135deg,#0b3d2e,#0b5d45); color: #f6f1e3; border-radius: 6px; padding: 9mm 10mm; margin: 4mm 0 6mm; border-inline-start: 2.2mm solid #c9a24a; } .v2030 p { margin: 0 0 3mm; line-height: 1.9; } .v2030 .lead { font-size: 13.5pt; font-weight: 600; } .v2030 .quote { font-size: 14pt; color: #e8c872; font-weight: 700; margin: 5mm 0 0; }
.cta { text-align: center; padding-top: 30mm; } .cta h1 { font-size: 42pt; color: #0b5d45; border: 0; } .cta .tag { font-size: 18pt; color: #7a5a1c; margin-bottom: 14mm; }
hr { border: 0; border-top: 1px solid #e4dfd3; margin: 16px 0; }
.note { font-size: 9pt; color: #5b6560; }
.mcover { justify-content: space-between; }
.invite { display: grid; grid-template-columns: minmax(0,1fr) 40mm; grid-template-areas: 'th qr' 'tx tx'; direction: rtl; gap: 8mm; align-items: center; border: 1.5px solid #b58a2a; background: #fbf3e0; border-radius: 10px; padding: 7mm; }
.invite h3 { margin: 0 0 2px; font-size: 15pt; color: #10261d; }
.invite p { margin: 4px 0; font-size: 9.5pt; }
.thumb { position: relative; display: block; border-radius: 8px; overflow: hidden; border: 1px solid #0b5d45; }
.thumb img { display: block; width: 100%; }
.thumb .play { position: absolute; inset: 0; margin: auto; width: 15mm; height: 15mm; border-radius: 50%; background: rgba(255,255,255,.93); }
.thumb .play::after { content: ""; position: absolute; top: 50%; left: 50%; transform: translate(-35%, -50%); border-style: solid; border-width: 3.4mm 0 3.4mm 5.6mm; border-color: transparent transparent transparent #0b5d45; }
.thumbs { grid-area: th; } .itext { grid-area: tx; } .qr { grid-area: qr; width: 40mm; min-width: 40mm; } .invite a { overflow-wrap: anywhere; } .qr svg { display: block; margin: 0 auto 2mm; }
`;

const LOGO = `<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><path fill="#0b5d45" d="M6 21v-8l14-9 14 9v4h-4v-2L20 8.5 10 15v6H6Zm28-1v7l-14 9-14-9v-3h4v1l10 6.5L30 25v-5h4Z"/><path fill="#8f6d36" d="m20 15 5 5-5 5-5-5 5-5Z"/></svg>`;


const LIVE = "https://ensaf-judges-24424.denmarkeast.cloudapp.azure.com";
function masterCover(date) {
  const qr = `<img src="${pathToFileURL(path.join(ASSETS, "master/qr-judges-video.png")).href}" style="width:34mm;height:34mm;display:block;margin:0 auto 2mm" alt="QR">`;
  const th = (l) => pathToFileURL(path.join(ASSETS, `master/thumb-${l}-4.png`)).href;
  return `<section class="cover mcover"><div><div class="brand"><span class="mark">${LOGO}</span> إنصاف <span style="font-weight:400;color:#5b6560;font-size:11pt">| Ensaf</span></div></div>
<div><h1>إنصاف: منصة إدارة شكاوى المستفيدين</h1><div class="rule"></div>
<p style="max-width:150mm;color:#4a524e">ملف التسليم الرئيسي لتحدي «تحليل وتصميم وتطوير نظام إلكتروني لإدارة شكاوى المستفيدين».</p>
<p style="font-size:14pt;font-weight:600;margin:6px 0">إعداد: الهنوف الفياض</p></div>
<div class="invite"><div class="thumbs"><a href="${LIVE}/judges/video" class="thumb"><img src="${th("ar")}" alt=""><span class="play"></span></a></div>
<div class="itext"><h3>عرض خاص وحصري للجنة التحكيم</h3>
<p>ندعوكم لمشاهدة شكوى واحدة تمر بكل أدوار النظام من التقديم إلى الإغلاق (نحو 4 دقائق، بنسختين عربية وإنجليزية). ${PRIVATE_MASTER ? "الصفحة خاصة وغير علنية، ورمز الدخول في بطاقة الدخول (البند 1-أ) داخل هذا الملف." : "الصفحة خاصة وغير علنية، ويُسلَّم رمز الدخول للجنة على حدة."}</p>
<p style="direction:ltr;text-align:right;font-size:9pt"><a href="${LIVE}/judges/video">${LIVE}/judges/video</a></p>
<p style="font-size:9pt;margin:0"><b>جرّب إنصاف (الصفحة الرئيسية):</b> <a href="${LIVE}/" style="direction:ltr;unicode-bidi:isolate">${LIVE}</a></p></div>
<div class="qr">${qr}<div style="font-size:8pt;color:#4a524e;text-align:center">امسحوا الرمز للفتح</div></div></div>
<div><div class="meta"><div><b>الإصدار:</b> ${PRIVATE_MASTER ? "نسخة خاصة بلجنة التحكيم (تحوي رمز الدخول؛ لا تُنشر)" : "النهائي للمراجعة"}</div><div><b>التاريخ:</b> ${date}</div><div><b>الجهة:</b> هيئة افتراضية لأغراض التحدي</div><div><b>النظام:</b> مستضاف على Azure، النسخة المجمّدة phase18-judges-final</div></div>
<p class="disclaimer">مشروع تدريبي لجهة افتراضية. لا يمثل أي جهة حكومية، وجميع الأسماء والبيانات الواردة وهمية.</p></div></section>`;
}

function page({ title, en, code, body, toc: tocIn, date, pages = {} }) {
  const MASTER = code === "DOC-MASTER"; const BIG = MASTER || code === "DOC-DETAIL";
  let toc = BIG ? tocIn.filter((t) => t.lvl === 1) : tocIn.filter((t) => t.lvl > 1);
  if (toc.filter((t) => t.lvl === 3).length > 14) toc = toc.filter((t) => t.lvl === 2);
  const tocHtml = toc.length > 3 ? `<section class="toc"><h2>المحتويات</h2><ol>${toc.map((t) => `<li class="l${t.lvl}"><a href="#${t.id}" style="color:inherit;text-decoration:none">${t.text}</a>${BIG ? `<span class="pn">${pages[t.id] ?? ""}</span>` : ""}</li>`).join("")}</ol></section>` : "";
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="${pathToFileURL(path.join(ASSETS, "fonts.css")).href}"><style>${CSS}</style></head><body>
${MASTER ? masterCover(date) : `<section class="cover"><div><div class="brand"><span class="mark">${LOGO}</span> إنصاف <span style="font-weight:400;color:#5b6560;font-size:11pt">| Ensaf</span></div></div>
<div><p style="color:#0b5d45;font-weight:600;margin:0 0 6px">${code}</p><h1>${title}</h1><div class="en">${en}</div><div class="rule"></div>
<p style="max-width:140mm;color:#4a524e">منصة إلكترونية لإدارة شكاوى المستفيدين ضد مقدمي الخدمات، من التقديم حتى إغلاق الشكوى.</p></div>
<div><div class="meta"><div><b>المشروع:</b> إنصاف — نظام إدارة الشكاوى</div><div><b>الإصدار:</b> 1.0</div><div><b>التاريخ:</b> ${date}</div><div><b>الجهة:</b> هيئة افتراضية لأغراض التحدي</div></div>
<p class="disclaimer">مشروع تدريبي لجهة افتراضية. لا يمثل أي جهة حكومية، وجميع الأسماء والبيانات الواردة وهمية.</p></div></section>`}
${tocHtml}<main>${body}</main>
<script src="${pathToFileURL(path.join(ROOT, "node_modules/mermaid/dist/mermaid.min.js")).href}"></script>
<script>
  mermaid.initialize({ startOnLoad: false, securityLevel: "loose", theme: "base", fontFamily: "IBM Plex Sans Arabic",
    themeVariables: { primaryColor: "#eef4f1", primaryBorderColor: "#0b5d45", primaryTextColor: "#10261d", lineColor: "#5b6560", fontSize: "13px", tertiaryColor: "#fbfaf7" },
    er: { useMaxWidth: true, layoutDirection: "TB" }, flowchart: { useMaxWidth: true, htmlLabels: true }, state: { useMaxWidth: true } });
  window.__ready = document.fonts.ready.then(() => mermaid.run({ querySelector: ".mermaid" })).then(() => true, (e) => { window.__err = String(e); return true; });
</script></body></html>`;
}

const OUTLINE_BIN = process.env.OUTLINE_BIN ?? path.join(ROOT, "scripts/bin/outline");
const filter = process.argv[2];
const files = PRIVATE_MASTER ? ["00-master.md"] : readdirSync(SRC).filter((f) => /^\d\d-.*\.md$/.test(f) && (!filter || f.includes(filter))).sort();
const browser = await chromium.launch();
const date = new Date().toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { year: "numeric", month: "long", day: "numeric" });
for (const f of files) {
  globalThis.__master = f.startsWith("00-") || f.startsWith("16-");
  let raw = expand(readFileSync(PRIVATE_MASTER ?? path.join(SRC, f), "utf8"), SRC);
  if (PRIVATE_MASTER) raw = raw
    .replace(/محفوظة مع حزمة التسليم/g, "مضمّنة في هذا الملف").replace(/\| الحزمة، فيديو/g, "| هذا الملف، فيديو")
    .replace(/برمز خاص تُسلّمه الطالبة للجنة على حدة/g, "برمز اللجنة الوارد في بطاقة الدخول (البند 1-أ) من هذا الملف")
    .replace(/رمز سري يُسلَّم للجنة على حدة/g, "رمز اللجنة الوارد في البطاقة 1-أ من هذا الملف")
    .replace(/وكلمة المرور لجميعها `Ensaf@2026`/g, "وكلمة المرور موحّدة للتشغيل المحلي (غير معروضة هنا)")
    .replace(/كلمة المرور لجميع الحسابات: `Ensaf@2026`\./g, "كلمة المرور موحّدة لحسابات التشغيل المحلي وغير معروضة هنا.")
    .replace(/الوثيقة 10(?!\d)/g, "الفصل 9")
    .replace(/\S+ رمز الدخول للجنة على حدة/g, "ورمز الدخول في البطاقة 1-أ من هذا الملف");
  const meta = Object.fromEntries([...raw.split("\n").slice(0, 4).join("\n").matchAll(/^<!--\s*(\w+):\s*(.*?)\s*-->$/gm)].map((m) => [m[1], m[2]]));
  const md = raw.replace(/^# .*\n/, "");
  const title = raw.match(/^# (.*)$/m)[1];
  const { html, toc } = render(md);
  const htmlPath = path.join(ASSETS, f.replace(/\.md$/, PRIVATE_MASTER ? ".private.html" : ".html"));
  const pdf = path.join(OUT, f.replace(/\.md$/, ".pdf"));
  const BIGDOC = ["DOC-MASTER", "DOC-DETAIL"].includes(meta.code);
  const pdfOpts = {
    path: pdf, format: "A4", printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, outline: BIGDOC, tagged: BIGDOC,
    headerTemplate: `<div style="width:100%;font-size:7.5px;color:#8a918d;padding:0 16mm;direction:rtl;font-family:sans-serif;display:flex;justify-content:space-between"><span>إنصاف — ${title}</span><span>${meta.code ?? ""}</span></div>`,
    footerTemplate: `<div style="width:100%;font-size:7.5px;color:#8a918d;text-align:center;font-family:sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
  };
  const renderOnce = async (pages) => {
    // page references: @@pg:heading text@@ becomes a link with the page number (resolved on the second pass)
    const refd = html.replace(/@@pg:(.+?)@@/g, (_, key) => { const t = toc.find((x) => x.text.includes(key.trim())); if (!t) { console.warn("  ! no heading for", key); return "—"; } return `<a class="pgref" href="#${t.id}">ص ${pages[t.id] ?? "؟"}</a>`; });
    // images are written relative to docs/deliverables; the html lives in docs/assets → rewrite to absolute file URLs
    const body = refd.replace(/src="(?!https?:|file:)([^"]+)"/g, (_, p) => `src="${pathToFileURL(path.resolve(SRC, p)).href}"`);
    writeFileSync(htmlPath, page({ title, en: meta.en ?? "", code: meta.code ?? "", body, toc, date, pages }));
    const pg = await browser.newPage();
    await pg.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await pg.waitForFunction(() => window.__ready !== undefined);
    await pg.evaluate(() => window.__ready);
    const err = await pg.evaluate(() => window.__err);
    if (err) console.warn(`  ! ${f}: diagram error: ${err}`);
    await pg.pdf(pdfOpts);
    const ids = await pg.evaluate(() => [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => h.id));
    await pg.close();
    return ids;
  };
  let ids = await renderOnce({});
  if (BIGDOC) {
    const { execFileSync } = await import("node:child_process");
    const nums = execFileSync(OUTLINE_BIN, [pdf]).toString().trim().split(",").map(Number);
    if (nums.length !== ids.length) console.warn(`  ! outline ${nums.length} vs headings ${ids.length}`);
    const pages = {}; ids.forEach((id, i) => { if (id) pages[id] = nums[i]; });
    ids = await renderOnce(pages);
  }
  if (PRIVATE_MASTER) { const { unlinkSync } = await import("node:fs"); unlinkSync(htmlPath); }
  console.log("✓", PRIVATE_MASTER ? "(private edition written outside the repo)" : path.relative(ROOT, pdf));
}
await browser.close();
