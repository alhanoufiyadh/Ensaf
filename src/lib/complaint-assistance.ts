const rules = [
  { category: "الفوترة والرسوم", terms: [/فاتور[هة]|رسوم|خصم مكرر|\b(invoice|bill(?:ing)?|charge[ds]?)\b/giu] },
  { category: "انقطاع الخدمة", terms: [/انقطاع|توقف الخدمة|لا يعمل|\b(outage|disconnection|no service)\b/giu] },
  { category: "جودة الخدمة", terms: [/بطء|ضعف التغطية|ضعف الجودة|\b(slow|poor coverage|low quality)\b/giu] },
  { category: "شروط العقد والاشتراك", terms: [/اشتراك|عقد|تجديد|إلغاء|\b(subscription|contract|renewal|cancellation)\b/giu] },
  { category: "تعامل خدمة العملاء", terms: [/لم يرد|عدم الرد|سوء التعامل|\b(no response|customer support)\b/giu] },
  { category: "التأخر في التسليم أو التنفيذ", terms: [/تأخر|لم يصل|لم يتم التسليم|\b(delay(?:ed)?|not delivered|late delivery)\b/giu] },
];

function clean(text: string) {
  return text.toLowerCase().normalize("NFKC").replace(/[\u064B-\u065F\u0640]/g, "");
}

export function categorySuggestion(description: string, categories: { id: number; nameAr: string }[]) {
  if (description.trim().length < 12) return undefined;
  const input = clean(description);
  const scores = rules.flatMap(({ category, terms }) => {
    const option = categories.find(({ nameAr }) => nameAr === category);
    const matches = [...new Set(terms.flatMap((term) => Array.from(input.matchAll(term), (match) => match[0])))];
    return option && matches.length ? [{ ...option, matches }] : [];
  }).sort((a, b) => b.matches.length - a.matches.length);
  return scores[0] && scores[0].matches.length !== scores[1]?.matches.length ? scores[0] : undefined;
}

export function similarComplaintText(a: string, b: string): boolean {
  const tokens = (text: string) => new Set(clean(text).match(/[\p{L}\p{N}]{3,}/gu) ?? []);
  const left = tokens(a);
  const right = tokens(b);
  const shared = [...left].filter((token) => right.has(token)).length;
  return shared >= 4 && shared / (left.size + right.size - shared) >= 0.52;
}
