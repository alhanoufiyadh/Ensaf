/** Checks that a translation kept the numbers of the source (amounts, dates, references). */
const west = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
const runs = (s: string) => west(s).replace(/(\d)[,٬](?=\d{3})/g, "$1").match(/\d+/g) ?? [];

/** Counts and month numbers ("2회", "12月") turn into words in translation, so they are not expected back as digits. */
const WORDY = /(\d+)\s*(?=[월月회回次번개個个])/gu;
// A month written as a number inside a date ("tháng 12", "de 12", "ธันวาคม") becomes a month name in the translation; the day and year are still checked.
const MONTH_NUMBER = /(?<=\b(?:tháng|thang|bulan|bulan ke-|month)\s)\d{1,2}\b/giu;

export function missingNumbers(source: string, output: string): string[] {
  source = west(source).replace(WORDY, " ").replace(MONTH_NUMBER, " ");
  const have = new Map<string, number>();
  for (const n of runs(output)) have.set(n, (have.get(n) ?? 0) + 1);
  const need = new Map<string, number>();
  for (const n of runs(source)) need.set(n, (need.get(n) ?? 0) + 1);
  const missing: string[] = [];
  for (const [n] of need) if (!have.has(n)) missing.push(n);
  return missing;
}

/** Share (0..1) of the output's letters that are in the script of the target language. */
export function scriptShare(output: string, target: "ar" | "en"): number {
  const letters = output.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return 0;
  return letters.filter((c) => (target === "ar" ? /\p{Script=Arabic}/u : /\p{Script=Latin}/u).test(c)).length / letters.length;
}
/** True when the output is mostly in the script of the requested target language. */
export function scriptMatches(output: string, target: "ar" | "en"): boolean {
  const letters = output.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const share = (re: RegExp) => letters.filter((c) => re.test(c)).length / letters.length;
  return target === "ar" ? share(/\p{Script=Arabic}/u) > 0.6 : share(/\p{Script=Latin}/u) > 0.85;
}

const COMMON_CAPS = /^(Desember|Januari|Februari|Maret|Agustus|Oktober|Aralık|Ocak|Şubat|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Pazartesi|Cuma|Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre|Janeiro|Fevereiro|Março|Maio|Junho|Julho|Setembro|Outubro|Novembro|Dezembro|Januar|Februar|März|Juni|Juli|Dezember|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Janvier|Février|Mars|Avril|Mai|Juin|Juillet|Août|Septembre|Octobre|Novembre|Décembre|Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche|Riyal|Riyals)$/i;
/** Latin-script names and brands in the source (two or more letters, capitalised) that should survive translation as written. */
export function missingNames(source: string, output: string, lang?: string | null): string[] {
  // German capitalises every noun, so a capital letter says nothing about a name there; the check would only produce false alarms.
  if (lang === "de") return [];
  const lowerOut = output.toLowerCase();
  const found = new Set<string>();
  // A capitalised word right after a full stop starts a sentence and is not necessarily a name.
  const re = /(^|[^.!?؟۔]\s+|[^\p{Script=Latin}\s])(\p{Lu}[\p{Script=Latin}'’-]{2,}(?:\s+\p{Lu}[\p{Script=Latin}'’-]{2,})*)/gu;
  const nonLatinSource = (source.match(/\p{L}/gu) ?? []).filter((c) => !/\p{Script=Latin}/u.test(c)).length > source.length * 0.2;
  for (const m of source.matchAll(re)) {
    const name = m[2];
    if (/^[\p{Lu}]{2,5}$/u.test(name) || COMMON_CAPS.test(name)) continue; // SAR, ATM, SIM: acronyms are often legitimately rewritten
    if (!nonLatinSource && (m[1] === "" || /^\s*$/.test(m[1]))) continue; // first word of a Latin-script text
    found.add(name);
  }
  return [...found].filter((n) => !lowerOut.includes(n.toLowerCase()) && !n.toLowerCase().split(/\s+/).every((w) => lowerOut.includes(w)));
}

const SOURCE_REFUND = /(استرداد|استرجاع|ارجاع (المبلغ|فلوس)|رد (المبلغ|فلوس)|رجع(وا)? (لي )?فلوس|تعويض|refund|reimburs|compensat|money back|환불|보상|退款|退还|赔偿|补偿|返金|払い戻し|補償|रिफंड|वापसी|वापस|मुआवज़ा|मुआवजा|ریفنڈ|واپسی|معاوضہ|rembours|dédommag|compens)/iu;
const OUTPUT_REFUND = /(استرداد|استرجاع|استعاد|تعويض|إرجاع|ارجاع|إعادة (ال)?(مبلغ|أموال|فلوس|رسوم)|رد (ال)?(مبلغ|أموال)|يُعاد|ردّ|(يُرجع|يرجع|ترجع|يُعيد|يعيد|برد|يرد|رد)(\s+\S+)?\s+(ال)?(مبلغ|أموال|مال|فلوس|رسوم)|refund|reimburs|compensat|money back|returned|repaid|repay|credited|recover)/iu;
/** True when the source asks for a refund or compensation but the output no longer mentions one. */
export function refundDropped(source: string, output: string): boolean {
  return SOURCE_REFUND.test(source) && !OUTPUT_REFUND.test(output);
}

const dense = (s: string) => s.length + 1.5 * (s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0);
/** "short" when the output is far shorter than the source suggests (sentences may be missing), "long" when it is far longer (invented text). */
export function lengthRatioWarning(source: string, output: string): "short" | "long" | null {
  const s = dense(source.trim()), o = dense(output.trim());
  if (s < 60) return o > s * 4 + 80 ? "long" : null;
  if (o < s * 0.4) return "short";
  if (o > s * 3.2 + 80) return "long";
  return null;
}

/** Latin words in an Arabic translation that were not in the source: a sign the model slipped a foreign word into the sentence. */
export function strayLatin(source: string, output: string): string[] {
  const words = (x: string) => (x.match(/\p{Script=Latin}{4,}/gu) ?? []).map((w) => w.toLowerCase());
  const known = new Set(words(source));
  return [...new Set(words(output).filter((w) => !known.has(w)))];
}

/**
 * The model handed the text back untouched (most often between languages that share a script, such as Persian or Urdu
 * into Arabic). Compared as sets of words, ignoring digits and punctuation.
 */
export function unchangedFrom(source: string, output: string): boolean {
  const words = (s: string) => new Set(s.toLowerCase().match(/\p{L}{2,}/gu) ?? []);
  const a = words(source), b = words(output);
  if (a.size < 4) return false;
  const shared = [...a].filter((w) => b.has(w)).length;
  return shared / a.size >= 0.8 && shared / Math.max(b.size, 1) >= 0.8;
}
