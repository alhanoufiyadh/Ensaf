// Ensaf Smart Assistant: local, deterministic, rule-based text analysis.
// It is NOT a language model. It matches keyword patterns (Modern Standard Arabic, common Saudi
// colloquial wording and English), counts them, and reports exactly which words led to each
// suggestion. Nothing here calls a network service, stores text, or decides anything: every
// result is a suggestion that a person must review and may ignore.
import { detectLanguage } from "@/lib/translate/detect";
import { DICTIONARY, type CategoryCode, type DocCode, type MissingCode, type SubCode } from "./dictionary";
import { FOREIGN_TERMS, denseUnits } from "./terms";

export type AssistLocale = "ar" | "en";
type Bi = readonly [string, string];

export const ASSISTANT_DISCLOSURE: Bi = [DICTIONARY.ar.ui.disclosure, DICTIONARY.en.ui.disclosure];

const norm = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").normalize("NFKC").toLowerCase().replace(/[\u064B-\u065F\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");

type Sector = "TELECOM" | "ENERGY" | "WATER" | "TRANSPORT" | "ECOMMERCE" | "BANKING";
// Words are written in normalised form (no diacritics, alef variants unified, final ة→ه, ى→ي).
const SECTOR_TERMS: Record<Sector, string[]> = {
  TELECOM: ["نت ", "الانترنت", "انترنت", "شبكه", "تغطيه", "رصيد", "باقه", "شريحه", "جوال", "مكالمات", "فايبر", "راوتر", "سرعه", "internet", "mobile", "network", "coverage", "sim ", "data plan", "calls", "fiber", "router"],
  ENERGY: ["كهرباء", "الكهرباء", "التيار", "عداد", "فاتوره الكهرباء", "غاز", "طاقه", "انقطاع التيار", "electricity", "power cut", "meter", "gas ", "no power", "power", "power outage"],
  WATER: ["ماء", "المياه", "مياه", "تسرب", "ضغط الماء", "عداد المياه", "صرف", "water", "leak", "pressure", "sewage"],
  TRANSPORT: ["رحله", "تذكره طيران", "تذكره السفر", "تذاكر الطيران", "طيران", "حقيبه", "الامتعه", "قطار", "باص", "تاكسي", "مطار", "تاخير الرحله", "flight", "flight ticket", "plane ticket", "luggage", "baggage", "train", "bus", "airport", "taxi", "ride"],
  ECOMMERCE: ["طلب", "متجر", "توصيل", "شحنه", "استرجاع", "ارجاع", "منتج", "تالف", "تسليم", "اونلاين", "order", "delivery", "refund", "parcel", "product", "store", "shipment", "return"],
  BANKING: ["بنك", "حساب", "بطاقه", "تحويل", "قرض", "تمويل", "ايبان", "صراف", "اتمتة", "bank", "account", "card", "transfer", "loan", "iban", "atm", "mortgage"],
};

type CategoryKey = "BILLING" | "OUTAGE" | "QUALITY" | "CONTRACT" | "SUPPORT" | "DELAY" | "SAFETY";
const CATEGORY_TERMS: Record<CategoryKey, string[]> = {
  BILLING: ["فاتوره", "رسوم", "خصم", "خصموا", "سحبوا", "سحب مبلغ", "مبلغ", "مكرر", "ريال", "غلط في الحساب", "فلوسي", "استرداد", "invoice", "bill", "charge", "fee", "overcharg", "double", "refund", "money"],
  OUTAGE: ["انقطاع", "قاطع", "قاطعين", "قطعوا", "انقطعت", "ما يشتغل", "ماشتغل", "ما اشتغل", "توقفت الخدمه", "توقف", "لا يعمل", "outage", "no power", "power cut", "no electricity", "no water", "no internet", "no service", "down", "not working", "disconnect", "cut off"],
  QUALITY: ["بطيء", "بطء", "ضعيف", "ضعف", "تقطيع", "يقطع", "رديء", "سيئ", "جوده", "slow", "poor", "weak", "unstable", "lag", "quality", "dropping"],
  CONTRACT: ["عقد", "اشتراك", "تجديد", "الغاء", "شروط", "التزام", "غرامه", "contract", "subscription", "renew", "cancel", "terms", "penalty"],
  SUPPORT: ["ما رد", "ما يردون", "ما ردوا", "لم يرد", "عدم الرد", "خدمه العملاء", "موظف", "سوء تعامل", "اهانه", "تجاهل", "no response", "customer service", "support", "rude", "ignored", "agent", "unanswered"],
  DELAY: ["تاخر", "تاخير", "متاخر", "لم يصل", "ما وصل", "ما وصلني", "لم يتم التسليم", "انتظر", "منتظر", "delay", "late", "not delivered", "waiting", "never arrived", "still waiting"],
  SAFETY: ["خطر", "اصابه", "حريق", "ماس كهربائي", "تسمم", "سلامه", "امان", "احتيال", "نصب", "اختراق", "سرقه", "danger", "injur", "fire", "hazard", "safety", "fraud", "scam", "hacked", "stolen"],
};
const CATEGORY_AR: Record<CategoryKey, string> = {
  BILLING: "الفوترة والرسوم", OUTAGE: "انقطاع الخدمة", QUALITY: "جودة الخدمة", CONTRACT: "شروط العقد والاشتراك",
  SUPPORT: "تعامل خدمة العملاء", DELAY: "التأخر في التسليم أو التنفيذ", SAFETY: "السلامة والأمان",
};
const CATEGORY_EN: Record<CategoryKey, string> = {
  BILLING: "Billing and charges", OUTAGE: "Service outage", QUALITY: "Service quality", CONTRACT: "Contract and subscription terms",
  SUPPORT: "Customer service handling", DELAY: "Delay in delivery or fulfilment", SAFETY: "Safety and security",
};

const SUB_CODES: SubCode[] = ["BILLING_DUP", "BILLING_REFUND", "BILLING_WRONG", "OUTAGE_LONG", "QUALITY_SLOW", "QUALITY_COVERAGE", "CONTRACT_CANCEL", "CONTRACT_RENEW", "SUPPORT_NOREPLY", "DELAY_ORDER"];
const SUBCATEGORIES: { when: CategoryKey; terms: string[]; ar: string; en: string }[] = [
  { when: "BILLING", terms: ["مكرر", "مرتين", "double", "twice", "duplicate"], ar: "خصم أو فوترة مكررة", en: "Duplicate charge" },
  { when: "BILLING", terms: ["استرداد", "ارجاع", "فلوسي", "refund", "reimburse"], ar: "استرداد مبلغ", en: "Refund of an amount" },
  { when: "BILLING", terms: ["غلط", "خطا", "غير صحيح", "wrong", "incorrect"], ar: "مبلغ غير صحيح في الفاتورة", en: "Incorrect invoice amount" },
  { when: "OUTAGE", terms: ["ساعات", "يوم", "ايام", "hours", "days", "since"], ar: "انقطاع ممتد", en: "Extended outage" },
  { when: "QUALITY", terms: ["بطيء", "بطء", "slow", "speed"], ar: "بطء في الخدمة", en: "Slow service" },
  { when: "QUALITY", terms: ["تغطيه", "اشاره", "coverage", "signal"], ar: "ضعف التغطية", en: "Weak coverage" },
  { when: "CONTRACT", terms: ["الغاء", "cancel"], ar: "إلغاء الاشتراك", en: "Subscription cancellation" },
  { when: "CONTRACT", terms: ["تجديد", "renew"], ar: "تجديد تلقائي", en: "Automatic renewal" },
  { when: "SUPPORT", terms: ["ما رد", "ما ردوا", "لم يرد", "no response", "unanswered"], ar: "عدم الرد على الطلب", en: "No reply to a request" },
  { when: "DELAY", terms: ["شحنه", "توصيل", "طلب", "delivery", "order", "parcel"], ar: "تأخر توصيل طلب", en: "Late delivery of an order" },
];

export type Hit = { label: string; words: string[] };
export type Analysis = {
  language: AssistLocale;
  empty: boolean;
  sector: (Hit & { code: Sector }) | null;
  category: (Hit & { code: CategoryKey; nameAr: string; nameEn: string }) | null;
  subcategory: { code: SubCode; ar: string; en: string } | null;
  summary: string;
  /** `code` is the stable identifier; `doc` is set for suggested documents. The ar/en text is kept for the researcher tools. */
  missing: { key: string; code: MissingCode | "doc"; doc?: DocCode; ar: string; en: string; why: Bi }[];
  /** Language the text was read as (detected, or corrected by the beneficiary). */
  sourceLang: string | null;
  /** Structured facts behind the reasons, so every language can phrase them without re-running the analysis. */
  explain: { sectorWords: string[]; sectorTied: boolean; categoryWords: string[]; categoryTied: boolean; completeness: number } | null;
  completeness: number; // 0..100
  sensitive: { kind: string; ar: string; en: string }[];
  reasons: Bi[];
};

/** Highest score wins. On a tie the one whose words appear earliest in the text wins (the first problem mentioned); `tied` tells the caller. */
function pick<T extends { words: string[] }>(scores: T[], text: string): { top: T | null; tied: boolean } {
  if (!scores.length) return { top: null, tied: false };
  const sorted = [...scores].sort((a, b) => b.words.length - a.words.length);
  const best = sorted.filter((x) => x.words.length === sorted[0].words.length);
  if (best.length === 1) return { top: best[0], tied: false };
  const first = (x: T) => Math.min(...x.words.map((w) => { const i = text.indexOf(norm(w)); return i < 0 ? Infinity : i; }));
  return { top: [...best].sort((a, b) => first(a) - first(b))[0], tied: true };
}
const find = (text: string, terms: string[]) => [...new Set(terms.filter((w) => text.includes(norm(w))))].map((w) => w.trim());

/** First one or two sentences, cut at a word boundary: an extract, not a rewrite. */
function summarise(text: string, max = 190): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const parts = flat.split(/(?<=[.!؟?۔])\s+/).filter(Boolean);
  let out = "";
  for (const p of parts) {
    if ((out + " " + p).trim().length > max) break;
    out = (out + " " + p).trim();
    if (out.length > max * 0.6) break;
  }
  if (!out) out = flat.slice(0, max).replace(/\s+\S*$/, "");
  return out.length < flat.length && !/[.!؟?]$/.test(out) ? `${out}…` : out;
}

const SENSITIVE: { kind: string; re: RegExp; ar: string; en: string }[] = [
  { kind: "national-id", re: /(?<!\d)[12]\d{9}(?!\d)/, ar: "يبدو أن النص يحتوي رقم هوية أو إقامة. لا حاجة لكتابته هنا.", en: "This looks like a national ID or residency number. You do not need to write it here." },
  { kind: "card", re: /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/, ar: "يبدو أن النص يحتوي رقم بطاقة. احذفه واكتفِ بآخر أربعة أرقام.", en: "This looks like a card number. Remove it and keep only the last four digits." },
  { kind: "iban", re: /\bSA\d{2}[ ]?(?:\d[ ]?){18,22}\b/i, ar: "يبدو أن النص يحتوي رقم آيبان. لا تكتبه كاملاً.", en: "This looks like an IBAN. Do not write it in full." },
  { kind: "password", re: /(كلم[هة] المرور|كلم[هة] السر|الرقم السري|رمز التحقق|password|passcode|pin\b|otp)\s*[:=\-]?\s*\S{3,}/i, ar: "لا تكتب كلمات مرور أو رموز تحقق في الشكوى.", en: "Never write passwords or verification codes in a complaint." },
  { kind: "email", re: /[\w.+-]+@[\w-]+\.[\w.-]+/, ar: "يحتوي النص بريداً إلكترونياً. بياناتك محفوظة في حسابك، فلا حاجة لكتابتها.", en: "The text contains an email address. Your contact details are already on your account." },
  { kind: "phone", re: /(?<!\d)(?:\+?966|0)?5\d{8}(?!\d)/, ar: "يحتوي النص رقم جوال. بياناتك محفوظة في حسابك.", en: "The text contains a mobile number. Your contact details are already on your account." },
];

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits become 0-9, so amounts, dates, IDs and numbers are recognised in either form. */
export const toWesternDigits = (s: string) => s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966)).replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/[\u0E50-\u0E59]/g, (d) => String(d.charCodeAt(0) - 0x0e50));

export function analyzeComplaint(input: string, opts: { /** details already given in their own form fields (the complaint form), so they are not reported as missing */ known?: { date?: boolean; reference?: boolean };  locale?: AssistLocale; /** the beneficiary's text language; detected when omitted */ sourceLang?: string | null; /** a machine translation of the same text, read together with it */ extra?: string } = {}): Analysis {
  const own = toWesternDigits(input);
  const extra = opts.extra ? toWesternDigits(opts.extra) : "";
  const raw = extra ? `${own}\n${extra}` : own;
  const text = own.trim();
  const sourceLang = opts.sourceLang !== undefined ? opts.sourceLang : detectLanguage(text)?.code ?? null;
  const F = sourceLang ? FOREIGN_TERMS[sourceLang] : undefined;
  const arabic = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  const language: AssistLocale = arabic >= latin ? "ar" : "en";
  const t = norm(extra ? `${text} ${extra}` : text);
  const empty = text.length < 12;
  const reasons: Bi[] = [];

  // Sector
  const sectorScores = (Object.keys(SECTOR_TERMS) as Sector[]).map((code) => ({ code, words: find(t, [...SECTOR_TERMS[code], ...(F?.sector[code] ?? [])]) })).filter((s) => s.words.length).sort((a, b) => b.words.length - a.words.length);
  const ps = pick(sectorScores, t);
  const sector = !empty && ps.top ? { code: ps.top.code, label: ps.top.code, words: ps.top.words } : null;
  if (sector) reasons.push([`القطاع «${sector.words.slice(0, 3).join("، ")}» ← ${sector.code}${ps.tied ? " (تعادل: اخترنا الأسبق ذكراً في نصك)" : ""}`, `Sector: matched “${sector.words.slice(0, 3).join(", ")}”${ps.tied ? " (tie: the earliest mention was chosen)" : ""}`]);

  // Category
  const catScores = (Object.keys(CATEGORY_TERMS) as CategoryKey[]).map((code) => ({ code, words: find(t, [...CATEGORY_TERMS[code], ...(F?.category[code] ?? [])]) })).filter((s) => s.words.length);
  const pc = pick(catScores, t);
  const category = !empty && pc.top ? { code: pc.top.code, label: CATEGORY_AR[pc.top.code], words: pc.top.words, nameAr: CATEGORY_AR[pc.top.code], nameEn: CATEGORY_EN[pc.top.code] } : null;
  if (category) reasons.push([`التصنيف «${category.words.slice(0, 3).join("، ")}» ← ${category.nameAr}${pc.tied ? " (الكلمات تناسب أكثر من تصنيف؛ اخترنا الأسبق ذكراً، راجع اختيارك)" : ""}`, `Category: matched “${category.words.slice(0, 3).join(", ")}” → ${category.nameEn}${pc.tied ? " (the wording fits several categories; the earliest mention was chosen, please double-check)" : ""}`]);

  const subIndex = category ? SUBCATEGORIES.findIndex((s, i) => s.when === category.code && find(t, [...s.terms, ...(F?.sub[SUB_CODES[i]] ?? [])]).length) : -1;
  const sub = subIndex >= 0 ? SUBCATEGORIES[subIndex] : undefined;
  const subcategory = sub ? { code: SUB_CODES[subIndex], ar: sub.ar, en: sub.en } : null;
  if (sub) reasons.push([`التصنيف الفرعي: ${sub.ar}`, `Subcategory: ${sub.en}`]);

  // Facts that make a complaint workable
  const has = {
    date: /(\d{1,2}[\/\-.]\d{1,2}([\/\-.]\d{2,4})?)|(\d{4}-\d{2}-\d{2})|اليوم|امس|البارح|الاسبوع|الشهر|منذ|قبل\s+\d|رمضان|since|yesterday|last (week|month)|on \w+day|\d+ (days?|weeks?|months?) ago|ago\b/i.test(raw) || /\b(يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(t),
    amount: /(\d+([.,]\d+)?\s*(ريال|ر\.س|sar|sr|riyal))|((sar|sr)\s*\d+)/i.test(raw),
    reference: /(ENS|REF|TKT|INC|رقم (البلاغ|الطلب|التذكره|العمليه|الحجز)|reference|ticket|case|order) ?(no\.?|number|#|:)? ?[A-Z0-9-]{4,}/i.test(raw) || /(?<![\d])\d{6,}(?![\d])/.test(raw),
    contacted: /(تواصلت|اتصلت|راجعت|بلغت|قدمت بلاغ|ارسلت|كلمت|سجلت|contacted|called|reported|emailed|complained to|raised a ticket|chat)/i.test(t),
    impact: /(ما اقدر|ما قدرت|تضررت|خسرت|تعطل|لم استطع|متضرر|اثر|impact|unable|lost|cannot|couldn't|affected|damage)/i.test(t),
    enough: Math.max(denseUnits(text), extra.length) >= 80,
  };
  // Persian-style "ریال" and the per-language date, amount, action and impact wording.
  has.amount ||= /\d+([.,]\d+)?\s*ریال/.test(raw);
  if (opts.known?.date) has.date = true;
  if (opts.known?.reference) has.reference = true;
  if (F) { has.date ||= F.date.test(raw); has.amount ||= F.amount.test(raw); has.contacted ||= F.contacted.test(t); has.impact ||= F.impact.test(t); }
  const missing: Analysis["missing"] = [];
  const M = (code: MissingCode) => ({ key: code, code, ar: DICTIONARY.ar.missing[code].label, en: DICTIONARY.en.missing[code].label, why: [DICTIONARY.ar.missing[code].why, DICTIONARY.en.missing[code].why] as Bi });
  if (!empty) {
    if (!has.date) missing.push(M("date"));
    if (!has.contacted) missing.push(M("contacted"));
    if (!has.reference) missing.push(M("reference"));
    if (category && category.code === "BILLING" && !has.amount) missing.push(M("amount"));
    if (!has.impact) missing.push(M("impact"));
    if (!has.enough) missing.push(M("detail"));
  }
  const docCode: DocCode | null = category?.code === "BILLING" ? "BILLING" : category?.code === "OUTAGE" || category?.code === "QUALITY" ? "OUTAGE" : category?.code === "DELAY" ? "DELAY" : category?.code === "CONTRACT" ? "CONTRACT" : category?.code === "SUPPORT" ? "SUPPORT" : null;
  if (docCode) missing.push({ key: `doc-${DICTIONARY.en.doc[docCode]}`, code: "doc", doc: docCode, ar: `مستند مقترح: ${DICTIONARY.ar.doc[docCode]}`, en: `Suggested document: ${DICTIONARY.en.doc[docCode]}`, why: ["المستندات اختيارية لكنها تقصّر وقت الدراسة.", "Documents are optional but shorten the study."] });

  // Completeness: weighted checklist, shown with its parts so the number is explainable.
  const parts = [has.date, has.contacted, has.reference, has.impact, has.enough, !!category, !!sector];
  const completeness = empty ? 0 : Math.round((parts.filter(Boolean).length / parts.length) * 100);
  reasons.push([`الاكتمال ${completeness}% = عدد العناصر الموجودة من 7 (تاريخ، إجراء سابق، رقم مرجعي، أثر، تفصيل كافٍ، تصنيف واضح، قطاع واضح).`, `Completeness ${completeness}% = elements present out of 7 (date, prior action, reference, impact, enough detail, clear category, clear sector).`]);

  const sensitive = SENSITIVE.filter((s) => s.re.test(own)).map(({ kind, ar, en }) => ({ kind, ar, en }));
  void opts;
  return { sourceLang, explain: empty ? null : { sectorWords: sector?.words ?? [], sectorTied: !!sector && ps.tied, categoryWords: category?.words ?? [], categoryTied: !!category && pc.tied, completeness }, language, empty, sector: sector ? { ...sector, label: sector.code } : null, category, subcategory, summary: empty ? "" : summarise(SENSITIVE.reduce((acc, x) => acc.replace(new RegExp(x.re.source, x.re.flags.replace("g", "") + "g"), "[•••]"), text)), missing, completeness, sensitive, reasons };
}

/** Shared by the duplicate warning: similarity between two complaint texts (0..1, Jaccard on words). */
export function textSimilarity(a: string, b: string): number {
  const tokens = (s: string) => new Set(norm(s).match(/[\p{L}\p{N}]{3,}/gu) ?? []);
  const l = tokens(a), r = tokens(b);
  const shared = [...l].filter((x) => r.has(x)).length;
  return l.size + r.size - shared === 0 ? 0 : shared / (l.size + r.size - shared);
}
