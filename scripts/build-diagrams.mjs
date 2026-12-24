// Renders the bilingual diagram set. Editable sources: docs/diagrams/source/<lang>/*.mmd (Mermaid text).
// Exports: docs/diagrams/<lang>/<name>.{svg,png,pdf}. Fully local: Mermaid from node_modules + Playwright Chromium.
// Usage: node scripts/build-diagrams.mjs [name-filter]
import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);
process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.join(ROOT, ".playwright-browsers");
const { chromium } = await import("@playwright/test");
const { define, TITLES, FOOT } = await import("./diagrams-def.mjs");
const filter = process.argv[2];
const fontsCss = pathToFileURL(path.join(ROOT, "docs/assets/fonts.css")).href;
const browser = await chromium.launch();
const out = [];
for (const lang of ["ar", "en"]) {
  const defs = define(lang);
  mkdirSync(path.join(ROOT, "docs/diagrams/source", lang), { recursive: true });
  mkdirSync(path.join(ROOT, "docs/diagrams", lang), { recursive: true });
  for (const [name, body] of Object.entries(defs)) {
    if (filter && !name.includes(filter)) continue;
    const title = TITLES[name][lang === "ar" ? 0 : 1];
    const src = `---\ntitle: "${title}"\n---\n` + body.replace(/^---[\s\S]*?---\n/, "") + "\n";
    const isRaw = /^\s*<(svg|div)/.test(body);
    const srcDir = path.join(ROOT, "docs/diagrams/source", lang);
    if (isRaw) {
      writeFileSync(path.join(srcDir, `${name}.${body.trim().startsWith("<svg") ? "svg" : "html"}`), body.trim() + "\n");
      try { unlinkSync(path.join(srcDir, `${name}.mmd`)); } catch {}
    } else writeFileSync(path.join(srcDir, `${name}.mmd`), src);
    const dir = lang === "ar" ? "rtl" : "ltr";
    const html = `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><link rel="stylesheet" href="${fontsCss}">
<style>body{margin:0;background:#fff;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;direction:ltr} .nodeLabel,.label,.edgeLabel,foreignObject div{direction:${dir}} #wrap{display:inline-block;padding:28px;background:#fff} table.fl{border-collapse:collapse;font-size:13px} table.fl td{border:1px solid #c9d2cd;padding:2px 7px} table.fl td.n{font-weight:700;color:#0b5d45}</style></head>
<body><div id="wrap">${isRaw ? `<div id="m">${body}</div>` : `<pre class="mermaid" id="m">${src.replace(/</g, "&lt;")}</pre>`}${FOOT[lang]?.[name] ?? ""}</div>
${isRaw ? `<script>window.__ready=Promise.all([document.fonts.load('15px "IBM Plex Sans Arabic"',"أبجد"),document.fonts.load('15px "IBM Plex Sans Arabic"',"abc")]).then(()=>document.fonts.ready).then(()=>true);</script></body></html>` : `<script src="${pathToFileURL(path.join(ROOT, "node_modules/mermaid/dist/mermaid.min.js")).href}"></script>
<script>mermaid.initialize({startOnLoad:false,securityLevel:"loose",theme:"base",fontFamily:"IBM Plex Sans Arabic",
 themeVariables:{primaryColor:"#eef4f1",primaryBorderColor:"#0b5d45",primaryTextColor:"#10261d",lineColor:"#5b6560",fontSize:"15px",tertiaryColor:"#fbfaf7",titleColor:"#0b5d45"},
 er:{useMaxWidth:false,layoutDirection:"TB"},flowchart:{useMaxWidth:false,htmlLabels:true,nodeSpacing:40,rankSpacing:55,padding:12},state:{useMaxWidth:false},sequence:{useMaxWidth:false,mirrorActors:false,wrap:true,width:190}});
window.__ready=Promise.all([document.fonts.load('15px "IBM Plex Sans Arabic"',"أبجد"),document.fonts.load('15px "IBM Plex Sans Arabic"',"abc")]).then(()=>document.fonts.ready).then(()=>mermaid.run({querySelector:".mermaid"})).then(()=>{document.querySelectorAll("g.node.uc").forEach(g=>{const sh=g.querySelector(".label-container")||g.querySelector("rect,path");if(!sh)return;const b=sh.getBBox();const e=document.createElementNS("http://www.w3.org/2000/svg","ellipse");e.setAttribute("cx",b.x+b.width/2);e.setAttribute("cy",b.y+b.height/2);e.setAttribute("rx",b.width/2*1.12+6);e.setAttribute("ry",b.height/2*1.3);e.setAttribute("fill","#eef4f1");e.setAttribute("stroke","#0b5d45");e.setAttribute("stroke-width","1.6");sh.replaceWith(e);});return true},e=>{window.__err=(e&&(e.str||e.message))||JSON.stringify(e);return false});</script></body></html>`}`;
    const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1600, height: 1000 } });
    const tmp = path.join(process.env.DIAGRAM_TMP ?? "/private/tmp/claude-501/s/414872321956/scratchpad", `diagram-${lang}-${name}.html`);
    writeFileSync(tmp, html);
    await page.goto(pathToFileURL(tmp).href, { waitUntil: "load" });
    const ok = await page.evaluate(() => window.__ready);
    if (!ok) { console.error("FAILED", lang, name, await page.evaluate(() => window.__err)); await page.close(); continue; }
    const svg = await page.evaluate(() => document.querySelector("#m svg")?.outerHTML ?? "");
    if (svg) writeFileSync(path.join(ROOT, "docs/diagrams", lang, `${name}.svg`), `<?xml version="1.0" encoding="UTF-8"?>\n` + svg);
    const box = await page.locator("#wrap").boundingBox();
    await page.locator("#wrap").screenshot({ path: path.join(ROOT, "docs/diagrams", lang, `${name}.png`) });
    await page.pdf({ path: path.join(ROOT, "docs/diagrams", lang, `${name}.pdf`), width: `${Math.ceil(box.width)}px`, height: `${Math.ceil(box.height) + 2}px`, printBackground: true, pageRanges: "1" });
    out.push(`${lang}/${name} ${Math.round(box.width)}x${Math.round(box.height)}`);
    await page.close();
  }
}
await browser.close();
console.log(out.join("\n"));
