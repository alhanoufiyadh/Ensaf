// Bilingual diagram definitions. Each diagram is written once with t(ar, en), so the Arabic and English versions
// always have the same structure and content. Technical identifiers (table, status, route names) are never translated.
import { readFileSync } from "node:fs";
import path from "node:path";
import * as raw from "./diagrams-raw.mjs";

export const TITLES = {
  "01-use-case": ["مخطط حالات الاستخدام", "Use Case Diagram"],
  "02-architecture": ["مخطط البنية التقنية", "System Architecture"],
  "03-erd-identity": ["مخطط الكيانات والعلاقات: الهوية والمستخدمون", "ERD: Identity and Users"],
  "04-erd-core": ["مخطط الكيانات والعلاقات: الشكوى", "ERD: Complaint Core"],
  "05-erd-study": ["مخطط الكيانات والعلاقات: الدراسة واللجنة والقرار", "ERD: Study, Committee and Decision"],
  "06-erd-system": ["مخطط الكيانات والعلاقات: النظام والإعدادات", "ERD: System and Settings"],
  "07-lifecycle": ["دورة حياة الشكوى (مخطط الحالات)", "Complaint Lifecycle (State Diagram)"],
  "08-workflow": ["مخطط سير العمل بحسب الدور", "Workflow by Role"],
  "09-sequence-submit": ["مخطط التسلسل: تقديم شكوى بلغة أخرى", "Sequence: Submitting a Complaint in Another Language"],
  "10-sequence-committee": ["مخطط التسلسل: حوكمة اللجنة وإصدار القرار", "Sequence: Committee Governance and Decision"],
  "11-activity-handling": ["مخطط النشاط: معالجة الشكوى", "Activity: Complaint Handling"],
  "12-activity-committee": ["مخطط النشاط: قواعد اللجنة", "Activity: Committee Rules"],
  "13-dfd-context": ["مخطط تدفق البيانات: المستوى 0", "Data Flow: Context (Level 0)"],
  "14-dfd-level1": ["مخطط تدفق البيانات: المستوى 1", "Data Flow: Level 1"],
  "15-permissions": ["مخطط الصلاحيات: من يرى ويفعل ماذا", "Permissions: Who Can See and Do What"],
  "16-navigation": ["خريطة التنقل في المنصة", "Platform Navigation Map"],
  "17-deployment": ["النشر والبنية المستضافة وصول لجنة التحكيم", "Hosted Deployment and Judges Access"],
};

const gen = (f) => readFileSync(path.join(process.cwd(), "docs/deliverables/generated", f), "utf8");
const lines = (a) => a.filter(Boolean).join("\n");

export const FOOT = { ar: {}, en: {} };

export function define(lang) {
  const ar = lang === "ar";
  const t = (a, e) => (ar ? a : e);
  const q = (a, e) => `"${t(a, e)}"`;
  const D = {};

  D["01-use-case"] = raw.useCase(lang);

  D["02-architecture"] = `flowchart TB
  subgraph Client[${q("المتصفح (حاسب أو جوال)", "Browser (desktop or mobile)")}]
    UI[${q("واجهة عربية RTL وإنجليزية LTR<br/>نماذج، معالج، لوحات", "Arabic RTL and English LTR UI<br/>forms, wizard, dashboards")}]
    AS[${q("المساعد القائم على القواعد<br/>تحليل النص داخل المتصفح ولا يُرسل النص", "Rule-based assistant<br/>text analysis inside the browser, text is not sent")}]
  end
  CD[${q("Caddy على الآلة المستضافة<br/>HTTPS تلقائي وHSTS وحدّ الحجم", "Caddy on the hosted VM<br/>automatic HTTPS, HSTS, size limit")}]
  subgraph Server[${q("خادم Next.js 15 (Node.js)", "Next.js 15 server (Node.js)")}]
    direction TB
    P[${q("طبقة العرض<br/>src/app + src/components", "Presentation layer<br/>src/app + src/components")}]
    A[${q("الإجراءات<br/>src/server/actions", "Server Actions<br/>src/server/actions")}]
    G[${q("الحماية<br/>auth + access.ts<br/>الدور ونطاق السجل", "Security<br/>auth + access.ts<br/>role and record scope")}]
    JG[${q("بوابة المحكّمين<br/>رمز مُجزّأ وكوكي موقّعة", "Judges gate<br/>hashed code and signed cookie")}]
    W[${q("محرك سير العمل<br/>transitions + engine", "Workflow engine<br/>transitions + engine")}]
    CG[${q("قواعد الحوكمة<br/>committee-rules + committee.ts", "Governance rules<br/>committee-rules + committee.ts")}]
    S[${q("الخدمات<br/>complaints, risk, next-step,<br/>analytics, notify, audit", "Services<br/>complaints, risk, next-step,<br/>analytics, notify, audit")}]
    TS[${q("خدمة الترجمة<br/>المفاتيح على الخادم فقط + حدود يومية", "Translation service<br/>keys server-side only + daily budgets")}]
    V[${q("التحقق zod", "Validation (zod)")}]
    P --> A
    A --> V
    A --> G
    A --> W
    A --> CG
    A --> S
    A --> TS
    W --> S
    CG --> S
    P --> G
    G --> JG
  end
  DB[(${q("SQLite عبر Prisma<br/>28 جدولاً", "SQLite via Prisma<br/>28 tables")})]
  FS[(${q("storage/uploads<br/>مرفقات بأسماء عشوائية", "storage/uploads<br/>attachments, random names")})]
  OUT[[${q("صندوق الرسائل المحاكاة<br/>SMS وبريد (لا يُرسل فعلياً)", "Simulated outbox<br/>SMS and email (never really sent)")}]]
  GQ{{${q("Groq (المزوّد الأول)<br/>Qwen ثم gpt-oss-120b", "Groq (primary provider)<br/>Qwen, then gpt-oss-120b")}}}
  CF{{${q("Cloudflare Workers AI (المزوّد الثاني)<br/>Qwen ثم Mistral", "Cloudflare Workers AI (second provider)<br/>Qwen, then Mistral")}}}
  UI <-->|HTTPS| CD
  CD <-->|${q("طلبات وServer Actions", "requests and Server Actions")}| P
  S --> DB
  W --> DB
  CG --> DB
  S --> FS
  S --> OUT
  TS -->|${q("1 بطلب من المستخدم فقط", "1 only on user request")}| GQ
  TS -->|${q("2 عند الفشل أو نفاد الحد", "2 on failure or exhausted budget")}| CF`;

  D["03-erd-identity"] = gen("erd-identity.mmd");
  D["04-erd-core"] = gen("erd-core.mmd");
  D["05-erd-study"] = gen("erd-study.mmd");
  D["06-erd-system"] = gen("erd-system.mmd");

  const st = (id, a, e) => `  state ${q(a, e)} as ${id}`;
  D["07-lifecycle"] = lines([
    "stateDiagram-v2", "  direction TB",
    st("SUBMITTED", "مقدمة", "Submitted"), st("UNDER_REVIEW", "قيد الفرز", "Under screening"), st("ASSIGNED", "مسندة", "Assigned"),
    st("UNDER_INVESTIGATION", "قيد الدراسة", "Under study"), st("AWAITING_CLARIFICATION", "بانتظار الإفادة", "Awaiting information"),
    st("COMMITTEE_REVIEW", "معروضة على اللجنة", "With committee"), st("DECISION_ISSUED", "صدر القرار", "Decision issued"),
    st("PENDING_IMPLEMENTATION", "قيد التنفيذ", "Pending implementation"), st("IMPLEMENTATION_REPORTED", "تم الإبلاغ عن التنفيذ", "Implementation reported"),
    st("RESOLVED", "تم التحقق من التنفيذ", "Implementation verified"), st("CLOSED", "مغلقة", "Closed"), st("REJECTED", "مرفوضة شكلاً", "Rejected (formal)"),
    `  [*] --> SUBMITTED : ${t("T1 تقديم (مستفيد)", "T1 submit (beneficiary)")}`,
    `  SUBMITTED --> UNDER_REVIEW : ${t("T2 بدء الفرز", "T2 start screening")}`,
    `  UNDER_REVIEW --> REJECTED : ${t("T3 رفض شكلاً", "T3 reject")}`,
    `  UNDER_REVIEW --> ASSIGNED : ${t("T4 إسناد", "T4 assign")}`,
    `  ASSIGNED --> ASSIGNED : ${t("T5 إعادة إسناد (من مسندة أو قيد الدراسة أو بانتظار الإفادة، دون تغيير الحالة)", "T5 reassign (from assigned, under study or awaiting information; no status change)")}`,
    `  ASSIGNED --> UNDER_INVESTIGATION : ${t("T6 بدء الدراسة", "T6 start study")}`,
    `  UNDER_INVESTIGATION --> AWAITING_CLARIFICATION : ${t("T7 طلب إفادة (آلي)", "T7 info request (auto)")}`,
    `  AWAITING_CLARIFICATION --> UNDER_INVESTIGATION : ${t("T8 اكتمال الإفادات (آلي)", "T8 all answered (auto)")}`,
    `  UNDER_INVESTIGATION --> COMMITTEE_REVIEW : ${t("T9 رفع للجنة", "T9 submit to committee")}`,
    `  COMMITTEE_REVIEW --> UNDER_INVESTIGATION : ${t("T10 إعادة للدراسة", "T10 return for study")}`,
    `  COMMITTEE_REVIEW --> DECISION_ISSUED : ${t("T11 قرار بالأغلبية", "T11 majority decision")}`,
    `  DECISION_ISSUED --> PENDING_IMPLEMENTATION : ${t("T12 إحالة للتنفيذ", "T12 refer to provider")}`,
    `  DECISION_ISSUED --> CLOSED : ${t("T13 إغلاق دون تنفيذ (رفض أو لا إجراء)", "T13 close, no implementation (dismissed or no action)")}`,
    `  PENDING_IMPLEMENTATION --> IMPLEMENTATION_REPORTED : ${t("T14 بلاغ تنفيذ", "T14 report")}`,
    `  IMPLEMENTATION_REPORTED --> PENDING_IMPLEMENTATION : ${t("T15 رفض البلاغ", "T15 reject report")}`,
    `  IMPLEMENTATION_REPORTED --> RESOLVED : ${t("T16 تحقق", "T16 verify")}`,
    `  RESOLVED --> CLOSED : ${t("T17 إغلاق", "T17 close")}`,
    "  CLOSED --> [*]", "  REJECTED --> [*]",
  ]);

  D["08-workflow"] = raw.swimlane(lang);

  const seq = (rows) => rows.join("\n");
  D["09-sequence-submit"] = seq([
    "sequenceDiagram", "  autonumber",
    `  actor U as ${t("المستفيد", "Beneficiary")}`,
    `  participant AS as ${t("المساعد (المتصفح)", "Assistant (browser)")}`,
    `  participant F as ${t("معالج تقديم الشكوى", "Complaint wizard")}`,
    `  participant SA as Server Actions`,
    `  participant TS as ${t("خدمة الترجمة", "Translation service")}`,
    `  participant AI as ${t("Groq ثم Cloudflare", "Groq, then Cloudflare")}`,
    `  participant DB as ${t("قاعدة البيانات", "Database")}`,
    `  U->>AS: ${t("يكتب النص بلغته", "writes text in own language")}`,
    `  AS->>AS: ${t("كشف اللغة والتحليل داخل المتصفح", "detect language, analyse inside the browser")}`,
    `  AS-->>U: ${t("نتائج التحليل بلغته (لا يُرسل النص)", "analysis in own language (text is not sent)")}`,
    `  U->>F: ${t("تقديم شكوى بهذا النص (يُنقل داخل المتصفح)", "file complaint with this text (carried inside the browser)")}`,
    `  loop ${t("أثناء تعبئة الخطوات", "while filling in the steps")}`,
    `    F->>SA: ${t("حفظ مسودة تلقائي", "autosave draft")}`,
    `    SA->>DB: ComplaintDraft`,
    `  end`,
    `  opt ${t("ترجمة اختيارية", "optional translation")}`,
    `    U->>F: ${t("يوافق على إرسال النص للترجمة (نافذة الخصوصية)", "consents to send the text for translation (privacy dialog)")}`,
    `    F->>SA: translateAction`,
    `    SA->>TS: ${t("التحقق من حدود الاستخدام والحد اليومي", "check rate limits and daily budget")}`,
    `    TS->>AI: ${t("المحاولة الأولى (Groq: Qwen)", "first attempt (Groq: Qwen)")}`,
    `    alt ${t("فشل أو نفاد الحد", "failure or exhausted budget")}`,
    `      TS->>AI: ${t("المحاولات التالية (Groq: gpt-oss-120b ثم Cloudflare: Qwen ثم Mistral)", "next attempts (Groq: gpt-oss-120b, then Cloudflare: Qwen, then Mistral)")}`,
    `    end`,
    `    AI-->>TS: ${t("النص المترجم", "translated text")}`,
    `    TS-->>U: ${t("ترجمة للمراجعة والتعديل، الأرقام والمراجع محفوظة", "translation to review and edit, numbers and references kept")}`,
    `  end`,
    `  U->>SA: ${t("إرسال الشكوى (T1)", "submit complaint (T1)")}`,
    `  SA->>SA: ${t("تحقق zod ودور المستفيد وحد 3 شكاوى مفتوحة لكل مقدم خدمة", "zod validation, beneficiary role, limit of 3 open complaints per provider")}`,
    `  SA->>DB: ${t("رقم مرجعي فريد + الشكوى + المرفقات + السجل (معاملة واحدة)", "unique reference + complaint + files + history (one transaction)")}`,
    `  DB-->>SA: ENS-YYYY-NNNNNN`,
    `  SA-->>U: ${t("تأكيد وإشعار", "confirmation and notification")}`,
  ]);

  D["10-sequence-committee"] = seq([
    "sequenceDiagram", "  autonumber",
    `  actor M as ${t("عضو اللجنة", "Committee member")}`,
    `  participant UI as ${t("صفحة الشكوى", "Complaint page")}`,
    `  participant SA as Server Actions`,
    `  participant R as committee-rules`,
    `  participant DB as ${t("قاعدة البيانات", "Database")}`,
    `  M->>UI: ${t("فتح قائمة اللجنة", "open committee queue")}`,
    `  UI-->>M: ${t("الشكاوى دون تفاصيل حتى الإقرار", "cases without details until declaration")}`,
    `  M->>SA: declareConflictAction(CLEAR | RECUSED)`,
    `  SA->>DB: CommitteeDeclaration + AuditLog`,
    `  alt RECUSED`,
    `    SA-->>M: ${t("الاعتذار نهائي: لا تفاصيل ولا صوت ولا إصدار", "recusal is final: no details, no vote, no issuing")}`,
    `  else CLEAR`,
    `    SA-->>UI: ${t("تُفتح التفاصيل والتصويت", "details and voting unlocked")}`,
    `    loop ${t("كل عضو غير معتذر (يمكنه تعديل صوته)", "each non-recused member (may change the vote)")}`,
    `      M->>SA: castVoteAction`,
    `      SA->>DB: CommitteeVote + AuditLog`,
    `    end`,
    `    M->>SA: issueDecisionAction`,
    `    SA->>R: ${t("الأعضاء المؤهلون، النصاب (الافتراضي 3)، الأصوات، الأغلبية", "eligible members, quorum (default 3), votes, majority")}`,
    `    alt ${t("غير قابل للتحقق أو بانتظار الأصوات أو تعادل أو نتيجة مخالفة للأغلبية", "unreachable, awaiting votes, tie, or outcome differs from majority")}`,
    `      R-->>SA: ${t("رفض", "refused")}`,
    `      SA-->>M: ${t("رسالة توضح السبب", "message explains why")}`,
    `      opt ${t("يرى العضو إعادة الشكوى", "the member chooses to send it back")}`,
    `        M->>SA: returnToResearcherAction (${t("سبب إلزامي", "reason required")})`,
    `        SA->>DB: T10 + StatusHistory + AuditLog`,
    `      end`,
    `    else ${t("مستوفاة", "satisfied")}`,
    `      SA->>DB: Decision + T11 + StatusHistory + AuditLog (${t("معاملة", "transaction")})`,
    `      SA-->>M: ${t("صدر القرار", "decision issued")}`,
    `    end`,
    `  end`,
  ]);

  const dot = (id) => `${id}(( )):::startN`;
  D["11-activity-handling"] = `flowchart TB
  S((" ")):::startN --> A1
  A1[${q("[المستفيد] تقديم الشكوى (اختيارياً بعد مراجعة الترجمة)", "[Beneficiary] Submit complaint (optionally after reviewing translation)")}]
  R1[${q("[المستفيد] الرد على طلب إفادة موجّه إليه", "[Beneficiary] Answer a request addressed to them")}]
  A3[${q("[المدير] بدء الفرز", "[Manager] Start screening")}]
  D1{${q("مقبولة شكلاً؟", "Formally valid?")}}
  A4[${q("[المدير] إسناد لباحث (ترشيح + سبب)", "[Manager] Assign researcher (recommendation + reason)")}]
  D4{${q("يتطلب إجراءً من المزوّد؟", "Provider action required?")}}
  A11[${q("[المدير] إحالة القرار للتنفيذ", "[Manager] Refer decision for implementation")}]
  A12[${q("[المدير] إغلاق الشكوى", "[Manager] Close complaint")}]
  A5[${q("[الباحث] بدء الدراسة", "[Researcher] Start study")}]
  D2{${q("معلومات ناقصة؟", "Information missing?")}}
  A6[${q("[الباحث] طلب إفادة من المستفيد أو المزوّد أو الإدارة", "[Researcher] Request from beneficiary, provider or department")}]
  A7[${q("[الباحث] كتابة النتائج والتوصية ورفعها للجنة", "[Researcher] Write findings and recommendation, submit")}]
  D5{${q("البلاغ مطابق؟", "Report acceptable?")}}
  A8[${q("[اللجنة] إقرار تعارض المصالح ثم التصويت", "[Committee] Conflict declaration, then vote")}]
  D3{${q("نصاب وأغلبية؟", "Quorum and majority?")}}
  A9[${q("[اللجنة] إصدار القرار", "[Committee] Issue decision")}]
  RT[${q("[اللجنة] إعادة للدراسة بسبب (اختيارية)", "[Committee] Return for study with a reason (optional)")}]
  P1[${q("[المزوّد/الإدارة] الرد على طلب الإفادة", "[Provider/dept] Answer information request")}]
  A10[${q("[المزوّد] التنفيذ والإبلاغ", "[Provider] Implement and report")}]
  A1 --> A2[${q("رقم مرجعي فريد وإشعار", "Unique reference and notification")}] --> A3 --> D1
  D1 -- ${t("لا", "No")} --> E1((" ")):::endN
  D1 -- ${t("نعم", "Yes")} --> A4 --> A5 --> D2
  D2 -- ${t("نعم", "Yes")} --> A6
  A6 -.-> R1
  A6 -.-> P1
  R1 --> A5
  P1 --> A5
  D2 -- ${t("لا", "No")} --> A7 --> A8 --> D3
  D3 -- ${t("لا: بانتظار الأصوات أو تعديلها", "No: await or change votes")} --> A8
  D3 -- ${t("لا: عضو يقرر الإعادة", "No: a member returns it")} --> RT --> A5
  D3 -- ${t("نعم", "Yes")} --> A9 --> D4
  D4 -- ${t("لا (T13)", "No (T13)")} --> A12
  D4 -- ${t("نعم (T12)", "Yes (T12)")} --> A11 --> A10 --> D5
  D5 -- ${t("لا (T15)", "No (T15)")} --> A10
  D5 -- ${t("نعم (T16)", "Yes (T16)")} --> A12
  A12 --> F((" ")):::endN
  classDef startN fill:#10261d,stroke:#10261d
  classDef endN fill:#fff,stroke:#10261d,stroke-width:5px`;

  D["12-activity-committee"] = `flowchart TB
  S((" ")):::startN --> Q1[${q("الشكوى معروضة على اللجنة", "Case sent to committee")}]
  Q1 --> Q2[${q("العضو يرى الرقم المرجعي فقط", "Member sees the reference only")}]
  Q2 --> D1{${q("إقرار تعارض المصالح", "Conflict declaration")}}
  D1 -- RECUSED --> R1[${q("اعتذار نهائي: لا تفاصيل ولا صوت ولا إصدار", "Final recusal: no details, no vote, no issuing")}] --> E1((" ")):::endN
  D1 -- CLEAR --> V1[${q("فتح التفاصيل", "Details unlocked")}] --> V2[${q("تسجيل الصوت (يمكن تعديله)", "Cast vote (can be changed)")}]
  V2 --> D2{${q("الأعضاء المؤهلون (غير المعتذرين) ≥ النصاب؟", "Eligible (non-recused) members ≥ quorum?")}}
  D2 -- ${t("لا", "No")} --> B0[${q("غير قابل للتحقق: يلزم عضو إضافي أو خفض النصاب", "Unreachable: add a member or lower the quorum")}]
  D2 -- ${t("نعم", "Yes")} --> D2b{${q("الأصوات المُدلى بها ≥ النصاب؟", "Votes cast ≥ quorum?")}}
  D2b -- ${t("لا", "No")} --> B1[${q("بانتظار الأصوات: لا قرار بعد", "Awaiting votes: no decision yet")}]
  D2b -- ${t("نعم", "Yes")} --> D3{${q("أغلبية (أكثر من نصف الأصوات المُدلى بها)؟", "Majority (more than half of votes cast)?")}}
  D3 -- ${t("تعادل أو لا أغلبية", "Tie or none")} --> B2[${q("لا قرار: يعدّل الأعضاء أصواتهم أو يُعيد عضو الشكوى للباحث (T10)", "No decision: members change votes, or one returns the case (T10)")}]
  D3 -- ${t("نعم", "Yes")} --> D4{${q("نتيجة القرار = نتيجة الأغلبية؟", "Outcome equals majority?")}}
  D4 -- ${t("لا", "No")} --> B3[${q("رفض الخادم", "Server refuses")}]
  D4 -- ${t("نعم", "Yes")} --> I1[${q("إصدار القرار T11 مع التدقيق", "Issue decision T11 with audit")}] --> F((" ")):::endN
  classDef startN fill:#10261d,stroke:#10261d
  classDef endN fill:#fff,stroke:#10261d,stroke-width:5px`;

  D["13-dfd-context"] = `flowchart LR
  BEN[${q("المستفيد", "Beneficiary")}]
  STAFF[${q("الموظفون: مدير، باحث، لجنة", "Staff: manager, researcher, committee")}]
  PRV[${q("مقدم الخدمة والإدارات", "Provider and departments")}]
  TR[${q("خدمة الترجمة", "Translation service")}]
  MSG[${q("خدمة الرسائل (محاكاة)", "Messaging service (simulated)")}]
  P((${q("0 نظام إنصاف", "0 Ensaf system")}))
  BEN -->|${q("بيانات التسجيل والدخول، شكوى، مرفقات، ردود", "registration and sign-in data, complaint, files, replies")}| P
  P -->|${q("رقم مرجعي، حالة، قرار، إشعارات", "reference, status, decision, notifications")}| BEN
  STAFF -->|${q("بيانات الدخول، فرز، دراسة، إقرار، تصويت، قرار", "sign-in data, screening, study, declaration, vote, decision")}| P
  P -->|${q("قوائم، أولويات، تنبيهات", "queues, priorities, alerts")}| STAFF
  PRV -->|${q("بيانات الدخول، ردود، بلاغات تنفيذ", "sign-in data, replies, implementation reports")}| P
  P -->|${q("طلبات إفادة وقرارات", "requests and decisions")}| PRV
  P -->|${q("نص للترجمة بطلب المستخدم", "text, on user request")}| TR
  TR -->|${q("نص مترجم", "translated text")}| P
  P -->|${q("رسائل SMS وبريد (محاكاة)", "SMS and email (simulated)")}| MSG`;

  const F14_HEAD = `flowchart TB
  BEN[${q("المستفيد", "Beneficiary")}]
  STAFF[${q("الموظفون", "Staff")}]
  PRV[${q("مقدم الخدمة والإدارات", "Provider and departments")}]
  TR[${q("خدمة الترجمة", "Translation service")}]
  MSG[${q("خدمة الرسائل (محاكاة)", "Messaging service (simulated)")}]
  P1((${q("1 الدخول والتسجيل", "1 Access")}))
  subgraph CORE[${q("العمليات 2 إلى 6: كلٌّ منها يكتب سجل تدقيق وإشعاراً", "Processes 2 to 6: each writes an audit entry and a notice")}]
    direction TB
    P2((${q("2 استقبال الشكوى", "2 Intake")}))
    P3((${q("3 الفرز والإسناد", "3 Screening and assignment")}))
    P4((${q("4 الدراسة وطلبات الإفادة", "4 Study and requests")}))
    P5((${q("5 حوكمة اللجنة والقرار", "5 Committee governance and decision")}))
    P6((${q("6 التنفيذ والإغلاق", "6 Implementation and closure")}))
  end
  P7((${q("7 الإشعارات والمؤشرات", "7 Notifications and insights")}))
  D1[(${q("D1 المستخدمون والجلسات", "D1 Users and sessions")})]
  D2[(${q("D2 الشكاوى والمرفقات والسجل", "D2 Complaints, files, history")})]
  D3[(${q("D3 الإقرارات والأصوات والقرارات", "D3 Declarations, votes, decisions")})]
  D4[(${q("D4 التدقيق والإعدادات", "D4 Audit and settings")})]
  D5[(${q("D5 الإشعارات والرسائل", "D5 Notifications and messages")})]`;
  const F14 = [
    ["BEN", "P1", "بيانات التسجيل والدخول", "registration and sign-in data"],
    ["STAFF", "P1", "بيانات الدخول", "sign-in data"],
    ["PRV", "P1", "بيانات الدخول", "sign-in data"],
    ["P1", "D1", "حساب وجلسة", "account and session"],
    ["D1", "P1", "بيانات التحقق", "verification data"],
    ["P1", "D5", "رمز تحقق", "one-time code"],
    ["BEN", "P2", "شكوى ومرفقات", "complaint and files"],
    ["P2", "BEN", "رقم مرجعي وتأكيد", "reference and confirmation"],
    ["P2", "TR", "نص بطلب المستخدم", "text on user request"],
    ["TR", "P2", "نص مترجم", "translated text"],
    ["P2", "D2", "الشكوى والمرفقات", "complaint and files"],
    ["D2", "P3", "الشكاوى الواردة", "incoming complaints"],
    ["P3", "D2", "الحالة والإسناد", "status and assignment"],
    ["STAFF", "P3", "قرار الفرز والإسناد", "screening and assignment decision"],
    ["STAFF", "P4", "طلبات إفادة، نتائج، توصية", "requests, findings, recommendation"],
    ["BEN", "P4", "ردود على طلبات الإفادة", "replies to information requests"],
    ["PRV", "P4", "ردود الجهات", "parties' replies"],
    ["P4", "PRV", "طلبات إفادة", "information requests"],
    ["D2", "P4", "ملف الشكوى", "complaint file"],
    ["P4", "D2", "طلبات وردود ونتائج", "requests, replies, findings"],
    ["STAFF", "P5", "إقرار وتصويت وقرار", "declaration, vote, decision"],
    ["D2", "P5", "ملف الشكوى والتوصية", "complaint file and recommendation"],
    ["P5", "D3", "إقرارات وأصوات وقرار", "declarations, votes, decision"],
    ["D3", "P5", "الأصوات الحالية", "current votes"],
    ["D3", "P6", "القرار", "decision"],
    ["STAFF", "P6", "إحالة وتحقق وإغلاق", "referral, verification, closure"],
    ["PRV", "P6", "بلاغ التنفيذ", "implementation report"],
    ["P6", "PRV", "قرار واجب التنفيذ", "decision to implement"],
    ["P6", "D2", "حالة التنفيذ والإغلاق", "implementation and closure status"],
    ["CORE", "D4", "تدقيق", "audit"],
    ["CORE", "D5", "إشعار", "notice"],
    ["D4", "P5", "النصاب والعتبات", "quorum and thresholds"],
    ["D2", "P7", "حالات الشكاوى", "complaint statuses"],
    ["D3", "P7", "القرارات", "decisions"],
    ["D5", "P7", "الإشعارات والرسائل", "notifications and messages"],
    ["D4", "P7", "العتبات", "thresholds"],
    ["P7", "BEN", "حالة، قرار، إشعارات", "status, decision, notifications"],
    ["P7", "STAFF", "قوائم، أولويات، تنبيهات", "queues, priorities, alerts"],
    ["P7", "MSG", "رسائل SMS وبريد (محاكاة)", "SMS and email (simulated)"],
  ];
  D["14-dfd-level1"] = `${F14_HEAD}
${F14.map((f, i) => `  ${f[0]} -->|F${i + 1}| ${f[1]}`).join("\n")}
  style CORE fill:#fbfaf7,stroke:#9aa39f,stroke-dasharray:5 4`;
  const nm = { BEN: t("المستفيد", "Beneficiary"), STAFF: t("الموظفون", "Staff"), PRV: t("مقدم الخدمة", "Provider"), TR: t("الترجمة", "Translation"), MSG: t("الرسائل", "Messaging"), CORE: t("العمليات 2–6", "Processes 2–6") };
  const pn = (x) => nm[x] ?? x.replace(/^P/, "P").replace(/^D(\d)$/, "D$1");
  const rowsF = F14.map((f, i) => `<tr><td class="n">F${i + 1}</td><td>${pn(f[0])} ← ${pn(f[1])}</td><td>${t(f[2], f[3])}</td></tr>`.replace("←", ar ? "←" : "→"));
  const half = Math.ceil(rowsF.length / 2);
  FOOT[lang]["14-dfd-level1"] = `<div style="margin-top:14px;font-size:13px;direction:${ar ? "rtl" : "ltr"}"><div style="font-weight:700;color:#0b5d45;margin-bottom:4px">${t("فهرس تدفقات البيانات (من ← إلى)", "Data flow catalogue (from → to)")}</div><div style="display:flex;gap:18px"><table class="fl">${rowsF.slice(0, half).join("")}</table><table class="fl">${rowsF.slice(half).join("")}</table></div></div>`;

  D["15-permissions"] = raw.permissions(lang);

  D["16-navigation"] = `flowchart TB
  PUB([${q("الصفحات العامة: الرئيسية، دليل الاستخدام، الخصوصية، /forbidden", "Public pages: home, user guide, privacy, /forbidden")}]):::pub
  AUTH([${q("الدخول /login (كلمة المرور أو الرمز /login/otp ثم /login/otp/verify) والتسجيل /register", "Sign in /login (password, or one-time code /login/otp then /login/otp/verify) and /register")}]):::pub
  JG([${q("لجنة التحكيم: قسم الدخول التجريبي القابل للطي في /login، وصفحة /judges (برمز سري)، و/judges/video", "Judges: collapsible demo sign-in in /login, /judges (secret code), and /judges/video")}]):::pub
  PUB --> AUTH
  AUTH --> BEN
  AUTH --> STAFF
  JG --> BEN
  JG --> STAFF
  subgraph BEN[${q("المستفيد", "Beneficiary")}]
    B1(${q("الرئيسية", "Home")}) --> B2(${q("تقديم شكوى: 4 خطوات", "File a complaint: 4 steps")})
    B1 --> B3(${q("شكاواي وتفاصيل الشكوى", "My complaints and details")})
    B3 --> B4(${q("طباعة القرار /print/decisions", "Print decision /print/decisions")})
  end
  subgraph STAFF[${q("الموظفون والجهات", "Staff and parties")}]
    M(${q("المدير /admin: المتابعة، الشكاوى، الإنذار المبكر، المؤشرات /admin/metrics، توزيع العمل، التقارير، المستخدمون، الإعدادات والبيانات المرجعية /admin/settings، التدقيق، الرسائل المحاكاة", "Manager /admin: dashboard, complaints, early warning, metrics /admin/metrics, workload, reports, users, settings and reference data /admin/settings, audit, outbox")})
    R(${q("الباحث /researcher: الأولويات، الشكاوى المسندة، الدراسة", "Researcher /researcher: priorities, assigned complaints, study")})
    D(${q("الإدارة المساندة /department: طلبات الإفادة", "Support department /department: information requests")})
    P(${q("مقدم الخدمة /provider: الطلبات، القرارات للتنفيذ", "Provider /provider: requests, decisions to implement")})
    C(${q("اللجنة /committee: القضايا المعروضة، القرارات الصادرة", "Committee /committee: cases under review, issued decisions")})
    PR(${q("طباعة الشكوى /print/complaints (المدير والباحث واللجنة)", "Print complaint /print/complaints (manager, researcher, committee)")})
  end
  ALL([${q("لكل الأدوار: /notifications، /profile، اللغة والوصول والوضع الداكن", "All roles: /notifications, /profile, language, accessibility, dark mode")}]):::pub
  BEN --> ALL
  STAFF --> ALL
  classDef pub fill:#fbf3e0,stroke:#b58a2a,color:#10261d`;

  D["17-deployment"] = `flowchart LR
  USR([${q("المتصفح: لجنة التحكيم والمستخدمون", "Browser: judges and users")}]):::actor
  subgraph AZ[${q("Azure للطلاب: الدنمارك الشرقية، آلة افتراضية Ubuntu 24.04", "Azure for Students: Denmark East, Ubuntu 24.04 VM")}]
    CD(${q("Caddy: HTTPS تلقائي وHSTS وحدّ حجم الطلب", "Caddy: automatic HTTPS, HSTS, request size limit")})
    APP(${q("Next.js على Node 22 تحت systemd (إعادة تشغيل تلقائية)", "Next.js on Node 22 under systemd (auto restart)")})
    DB[(${q("SQLite", "SQLite")})]
    UP[(${q("المرفقات", "Attachments")})]
    MED[(${q("فيديو لجنة التحكيم (مجلد خاص)", "Judges videos (private folder)")})]
    JOB(${q("مؤقّتان: التذكيرات اليومية، والنسخ الاحتياطي ليلاً (14 يوماً)", "Timers: daily reminders, nightly backup (14 days)")})
    SEC(${q("fail2ban والتحديثات الأمنية التلقائية", "fail2ban and automatic security updates")})
  end
  EXT(${q("خدمات الترجمة الخارجية (Groq ثم Cloudflare) عند الطلب فقط", "External translation (Groq, then Cloudflare), only on request")}):::ext
  USR -->|HTTPS| CD --> APP
  APP --> DB
  APP --> UP
  APP -->|${q("بعد مرور رمز المحكّمين", "after the judges code")}| MED
  APP -.-> EXT
  JOB --> DB
  JOB --> UP
  classDef actor fill:#0b5d45,color:#fff,stroke:#0b5d45
  classDef ext stroke-dasharray:5 3,fill:#fff`;

  return D;
}
