/**
 * Generates the parts of the documentation that must match the code exactly:
 *  - data dictionary + ERD            ← prisma/schema.prisma (Prisma DMMF)
 *  - lifecycle state diagram + table  ← src/server/workflow/transitions.ts
 *  - screen inventory                 ← src/app/**\/page.tsx
 *  - test results                     ← docs/testing/*.json (saved real runs)
 * Output: docs/deliverables/generated/*. Run: npx tsx scripts/gen-docs.ts
 */
import { Prisma } from "@prisma/client";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { STATUSES, STATUS_META, TRANSITIONS } from "../src/server/workflow/transitions";
import { ROLE_LABELS } from "../src/lib/constants";

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs/deliverables/generated");
mkdirSync(OUT, { recursive: true });
const w = (f: string, s: string) => writeFileSync(path.join(OUT, f), s.trimEnd() + "\n");

/* ---------------- data dictionary + ERD ---------------- */
const MODEL_AR: Record<string, string> = {
  User: "جميع مستخدمي النظام بأدوارهم الستة، مع ربط اختياري بفريق أو إدارة أو مقدم خدمة.",
  Session: "جلسات الدخول. يُخزَّن تجزيء (SHA-256) للرمز فقط، ولا يُخزَّن الرمز نفسه.",
  OtpCode: "رموز التحقق لمرة واحدة للدخول برقم الجوال (مُجزّأة، صلاحية 5 دقائق، 3 محاولات).",
  ServiceProvider: "مقدمو الخدمة الذين تُقدَّم الشكاوى ضدهم (بيانات مرجعية).",
  Department: "الإدارات الداخلية في الهيئة التي تُطلب منها الإفادات.",
  Team: "فرق العمل التي تُسند إليها الشكاوى.",
  ComplaintCategory: "تصنيفات الشكاوى.",
  ResearcherCategory: "تخصصات الباحثين في التصنيفات (تُستخدم في ترشيح الإسناد).",
  Complaint: "الشكوى: الكيان المحوري، وحالتها الحالية ضمن دورة الحياة.",
  ReferenceCounter: "عدّاد سنوي لتوليد الأرقام المرجعية للشكاوى والقرارات دون تكرار.",
  StatusHistory: "سجل كل تغيير في حالة الشكوى (من، إلى، المنفّذ، التعليق).",
  Assignment: "سجل الإسناد وإعادة الإسناد، ومدى الالتزام بترشيح النظام.",
  Attachment: "المرفقات وسياقها (شكوى، رد، تنفيذ…). الملف نفسه خارج قاعدة البيانات.",
  InfoRequest: "طلبات الإفادة من الإدارات الداخلية أو مقدم الخدمة، وردودها ومواعيدها.",
  InternalNote: "ملاحظات داخلية للباحث لا تظهر للمستفيد.",
  InvestigationReport: "نتائج الدراسة وتوصية الباحث المرفوعة إلى اللجنة.",
  CommitteeReturn: "إعادات اللجنة للشكوى إلى الباحث مع السبب.",
  Decision: "قرار اللجنة: النتيجة، النص، المسوّغات، الإجراء التصحيحي.",
  ImplementationReport: "بلاغات مقدم الخدمة عن التنفيذ، ونتيجة تحقق الباحث منها.",
  Notification: "الإشعارات داخل النظام.",
  SimulatedMessage: "صندوق الرسائل المحاكاة (SMS والبريد) — لا يُرسل شيء فعلياً.",
  AuditLog: "سجل التدقيق: من فعل ماذا ومتى، مع القيم قبل التغيير وبعده.",
};
const TYPE_AR: Record<string, string> = { Int: "عدد صحيح", String: "نص", DateTime: "تاريخ ووقت", Boolean: "منطقي", Float: "عدد عشري" };

const models = Prisma.dmmf.datamodel.models;
let dict = "";
let erd = "erDiagram\n";
const rels: string[] = [];
for (const m of models) {
  dict += `### ${m.name}\n\n${MODEL_AR[m.name] ?? ""}\n\n| الحقل | النوع | إلزامي | ملاحظات |\n|---|---|---|---|\n`;
  erd += `  ${m.name} {\n`;
  const fkFields = new Set(m.fields.flatMap((f) => (f.relationFromFields ?? []) as string[]));
  for (const f of m.fields) {
    if (f.kind === "object") {
      if (f.relationFromFields && f.relationFromFields.length) {
        const fk = m.fields.find((x) => x.name === f.relationFromFields![0])!;
        const many = !(fk.isUnique || (fk.isId && !(m.primaryKey?.fields?.length)));
        const left = fk.isRequired ? "||" : "|o";
        const right = many ? "o{" : "o|";
        rels.push(`  ${f.type} ${left}--${right} ${m.name} : "${f.name}"`);
      }
      continue;
    }
    const notes: string[] = [];
    if (f.isId) notes.push("مفتاح أساسي");
    if (fkFields.has(f.name)) {
      const rel = m.fields.find((x) => x.kind === "object" && x.relationFromFields?.includes(f.name))!;
      notes.push(`مفتاح أجنبي → ${rel.type}`);
    }
    if (f.isUnique) notes.push("فريد");
    if (f.hasDefaultValue && !f.isId) {
      const d = f.default as unknown;
      const dv = typeof d === "object" && d && "name" in (d as object) ? `${(d as { name: string }).name}()` : JSON.stringify(d);
      notes.push(`افتراضي: \`${dv}\``);
    }
    if (f.isUpdatedAt) notes.push("يُحدَّث تلقائياً");
    if (f.documentation) notes.push(f.documentation.replace(/\n/g, " "));
    dict += `| \`${f.name}\` | ${TYPE_AR[f.type] ?? f.type} | ${f.isRequired ? "نعم" : "لا"} | ${notes.join("، ").replace(/\|/g, "\\|")} |\n`;
    const tag = f.isId ? " PK" : fkFields.has(f.name) ? " FK" : f.isUnique ? " UK" : "";
    erd += `    ${f.type.toLowerCase()} ${f.name}${tag}\n`;
  }
  const uniques = (m.uniqueFields ?? []).filter((u) => u.length > 1);
  if (uniques.length) dict += `\nقيود تفرد مركبة: ${uniques.map((u) => "`(" + u.join(", ") + ")`").join("، ")}\n`;
  dict += "\n";
  erd += "  }\n";
}
erd += rels.join("\n") + "\n";
w("data-dictionary.md", dict);
// full ERD with all fields is intentionally not rendered (unreadable on A4); see the dictionary
// (an all-entities overview was dropped: unreadable on A4)

/* per-domain ERDs: readable on an A4 page (PK/FK only; full fields are in the dictionary) */
const GROUPS: Record<string, string[]> = {
  "erd-identity": ["User", "Session", "OtpCode", "Team", "Department", "ServiceProvider", "ComplaintCategory", "ResearcherCategory"],
  "erd-core": ["Complaint", "StatusHistory", "Assignment", "Attachment", "*User", "*ServiceProvider", "*ComplaintCategory", "*Team", "*InfoRequest", "*ImplementationReport"],
  "erd-study": ["InfoRequest", "InternalNote", "InvestigationReport", "CommitteeReturn", "CommitteeVote", "CommitteeDeclaration", "Decision", "ImplementationReport", "*Complaint", "*Department", "*ServiceProvider", "*User"],
  "erd-system": ["*User", "*Complaint", "Notification", "SimulatedMessage", "AuditLog", "ReferenceCounter", "ComplaintDraft", "ComplaintSatisfaction", "DeadlineReminder", "AppSetting"],
};
for (const [file, names] of Object.entries(GROUPS)) {
  let g = "erDiagram\n" + (file === "erd-core" || file === "erd-study" ? "  direction LR\n" : "");
  for (const raw of names) {
    const stub = raw.startsWith("*"); // entity from another domain: show its primary key only
    const n = raw.replace("*", "");
    const m = models.find((x) => x.name === n)!;
    const compositePk = new Set<string>((m.primaryKey?.fields ?? []) as string[]);
    const compositeUq = (m.uniqueFields ?? []).filter((u) => u.length > 1);
    const isFk = (f: { name: string }) => m.fields.some((x) => x.relationFromFields?.includes(f.name));
    const isPk = (f: { name: string; isId: boolean }) => f.isId || compositePk.has(f.name);
    const shown = m.fields.filter((f) => f.kind !== "object" && (stub ? isPk(f) : isPk(f) || isFk(f) || f.isUnique || compositeUq.some((u) => u.includes(f.name))));
    g += `  ${n} {\n${shown.map((f) => {
      const tags = [isPk(f) ? "PK" : "", isFk(f) ? "FK" : "", f.isUnique && !isPk(f) ? "UK" : ""].filter(Boolean).join(",");
      const cu = compositeUq.filter((u) => u.includes(f.name)).map((u) => `UK(${u.join("+")})`).join(" ");
      return `    ${f.type.toLowerCase()} ${f.name}${tags ? " " + tags : ""}${cu ? ` "${cu}"` : ""}`;
    }).join("\n")}\n  }\n`;
  }
  g += rels.filter((r) => { const parts = r.trim().split(/\s+/); const ns = names.map((x) => x.replace("*", "")); return ns.includes(parts[0]) && ns.includes(parts[2]) && !(names.includes("*" + parts[0]) && names.includes("*" + parts[2])); }).join("\n");
  w(`${file}.mmd`, g);
}

/* ---------------- lifecycle ---------------- */
const actorAr = (a: string) => (a === "SYSTEM" ? "النظام (تلقائي)" : ROLE_LABELS[a as keyof typeof ROLE_LABELS] ?? a);
let st = "stateDiagram-v2\n  direction TB\n";
for (const s of STATUSES) st += `  state "${STATUS_META[s].label}" as ${s}\n`;
st += "  [*] --> SUBMITTED : T1 تقديم (مستفيد)\n";
for (const t of TRANSITIONS) for (const f of t.from) st += `  ${f} --> ${t.to} : ${t.key.split("_")[0]}\n`;
st += "  CLOSED --> [*]\n  REJECTED --> [*]\n";
w("lifecycle.mmd", st);

let tt = "| الرمز | من | إلى | المنفّذ | الإجراء | سبب إلزامي | يظهر للمستفيد |\n|---|---|---|---|---|---|---|\n";
tt += "| T1 | — | مقدمة | مستفيد | تقديم الشكوى | لا | نعم |\n";
for (const t of TRANSITIONS)
  tt += `| ${t.key.split("_")[0]} | ${t.from.map((f) => STATUS_META[f].label).join("، ")} | ${STATUS_META[t.to].label} | ${actorAr(t.actor)} | ${t.label} | ${t.reasonRequired ? "نعم" : "لا"} | ${t.isPublic ? "نعم" : "لا"} |\n`;
tt += "| T5 | مسندة، قيد الدراسة، بانتظار الإفادة | (دون تغيير) | مدير الشكاوى | إعادة الإسناد لباحث آخر | نعم | لا |\n";
let sl = "| الحالة | الاسم الداخلي | الاسم الظاهر للمستفيد | مرحلة الرحلة |\n|---|---|---|---|\n";
for (const s of STATUSES) sl += `| \`${s}\` | ${STATUS_META[s].label} | ${STATUS_META[s].publicLabel} | ${STATUS_META[s].stage} |\n`;
w("transitions.md", tt);
w("statuses.md", sl);

/* ---------------- screens ---------------- */
const pages: string[] = [];
(function walk(dir: string) {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n === "page.tsx" || n === "route.ts") pages.push(p);
  }
})(path.join(ROOT, "src/app"));
const toUrl = (p: string) => "/" + path.relative(path.join(ROOT, "src/app"), path.dirname(p)).split(path.sep).filter((s) => !/^\(.*\)$/.test(s)).join("/");
const area = (u: string) =>
  u.startsWith("/admin") ? "مدير الشكاوى" : u.startsWith("/beneficiary") ? "مستفيد" : u.startsWith("/researcher") ? "باحث" : u.startsWith("/department") ? "ممثل إدارة داخلية" : u.startsWith("/provider") ? "ممثل مقدم خدمة" : u.startsWith("/committee") ? "عضو اللجنة" : u.startsWith("/api") ? "واجهة ملفات/تقارير" : u.startsWith("/print") ? "طباعة" : u.startsWith("/notifications") || u.startsWith("/profile") ? "جميع المستخدمين" : "عام";
let sc = "| المسار | النوع | الفئة |\n|---|---|---|\n";
for (const p of pages.sort()) { const u = toUrl(p).replace(/\/$/, "") || "/"; sc += `| \`${u}\` | ${p.endsWith("route.ts") ? "API" : "صفحة"} | ${area(u)} |\n`; }
w("routes.md", sc);

/* ---------------- test results ---------------- */
const en = (t: string) => `<span dir="ltr" style="display:block;text-align:left">${t}</span>`;
const fmtMs = (n: number) => `<span style="white-space:nowrap">${n >= 1000 ? `${(n / 1000).toFixed(1)} ث` : `${Math.round(n)} م.ث`}</span>`;
let tr = "";
const unitP = path.join(ROOT, "docs/testing/unit-results.json");
if (existsSync(unitP)) {
  const u = JSON.parse(readFileSync(unitP, "utf8"));
  tr += `#### اختبارات الوحدة والتكامل (Vitest)\n\nتاريخ التشغيل: ${new Date(u.startTime).toISOString().replace("T", " ").slice(0, 16)} UTC — النتيجة: **${u.numPassedTests} ناجح من ${u.numTotalTests}**، فاشل: ${u.numFailedTests}.\n\n| الملف | الاختبار | النتيجة | المدة |\n|---|---|---|---|\n`;
  for (const f of u.testResults) for (const a of f.assertionResults)
    tr += `| ${en(path.relative(ROOT, f.name).replace("tests/", ""))} | ${en([...a.ancestorTitles, a.title].join(" › "))} | ${a.status === "passed" ? "ناجح" : "فاشل"} | ${fmtMs(a.duration ?? 0)} |\n`;
}
const e2eP = path.join(ROOT, "docs/testing/e2e-results.json");
if (existsSync(e2eP)) {
  const e = JSON.parse(readFileSync(e2eP, "utf8"));
  tr += `\n#### الاختبارات الشاملة عبر المتصفح (Playwright)\n\nتاريخ التشغيل: ${String(e.stats.startTime).replace("T", " ").slice(0, 16)} UTC — النتيجة: **${e.stats.expected} ناجح**، فاشل: ${e.stats.unexpected}، متذبذب: ${e.stats.flaky}، المدة الكلية: ${fmtMs(e.stats.duration)}.\n\n| الملف | الاختبار | الجهاز | النتيجة | المدة |\n|---|---|---|---|---|\n`;
  const walk = (s: { file?: string; specs?: unknown[]; suites?: unknown[] }) => {
    for (const sp of (s.specs ?? []) as { title: string; file: string; tests: { projectName: string; results: { status: string; duration: number }[] }[] }[])
      for (const t of sp.tests) { const r = t.results.at(-1)!; tr += `| ${en(sp.file)} | ${en(sp.title)} | ${t.projectName === "mobile" ? "جوال" : "سطح مكتب"} | ${r.status === "passed" ? "ناجح" : r.status} | ${fmtMs(r.duration)} |\n`; }
    for (const c of (s.suites ?? []) as never[]) walk(c);
  };
  for (const s of e.suites) walk(s);
}
w("test-results.md", tr);
console.log("generated:", readdirSync(OUT).join(", "));
