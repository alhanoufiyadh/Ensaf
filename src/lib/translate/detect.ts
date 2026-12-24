/**
 * Local language detection (no network). It reads Unicode scripts first and then, for Latin and
 * Arabic-script text, a few very common words. It is a hint shown to the beneficiary, never a
 * decision: the beneficiary always chooses the target language, and the badge can be wrong on
 * very short or mixed text, so `confidence` is exposed.
 */
export type Detected = { code: string; confidence: "high" | "low"; /** two scripts each make up a real share of the letters */ mixed?: boolean };

/** Letter shares by script, used to tell the person when a text mixes languages. */
function mixedScripts(letters: string[]): boolean {
  const n = letters.length;
  const share = (re: RegExp) => letters.filter((c) => re.test(c)).length / n;
  const shares = [share(/\p{Script=Latin}/u), share(/\p{Script=Arabic}/u), share(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u), share(/\p{Script=Hangul}/u), share(/\p{Script=Devanagari}/u)];
  return shares.filter((x) => x >= 0.25).length >= 2;
}

const SCRIPTS: [string, RegExp][] = [
  ["ko", /\p{Script=Hangul}/u], ["hi", /\p{Script=Devanagari}/u], ["th", /\p{Script=Thai}/u], ["he", /\p{Script=Hebrew}/u],
  ["el", /\p{Script=Greek}/u], ["ru", /\p{Script=Cyrillic}/u], ["bn", /\p{Script=Bengali}/u], ["ta", /\p{Script=Tamil}/u],
];
const WORDS: Record<string, string[]> = {
  en: ["the", "and", "my", "was", "have", "not", "for", "that", "with", "from", "this", "has", "been", "they", "but"],
  fr: ["le", "la", "les", "des", "est", "une", "pour", "pas", "mon", "mais", "dans", "sur", "avec", "que", "je"],
  es: ["el", "los", "las", "una", "por", "para", "pero", "con", "que", "mi", "fue", "han", "como"],
  de: ["der", "die", "und", "das", "ist", "nicht", "mit", "für", "ich", "ein", "eine", "wurde"],
  tr: ["bir", "ve", "bu", "için", "ama", "çok", "değil", "ben", "ile"],
  id: ["yang", "dan", "saya", "tidak", "untuk", "dengan", "ini", "itu", "sudah"],
  pt: ["não", "uma", "para", "com", "foi", "mas", "meu", "são", "dos"],
  it: ["il", "che", "non", "una", "per", "con", "sono", "ma", "della", "è"],
  vi: ["và", "của", "tôi", "không", "là", "có", "một", "được", "cho", "này", "đã", "với", "các", "những"],
};
const VI_ONLY = /[ăơưđạảấầẩẫậắằẳẵặẹẻẽềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/g;
const FA_WORDS = ["است", "را", "که", "این", "برای", "نیست", "های", "شده", "نمی", "کرده", "خود", "یک", "آن", "هستم", "کردم", "بود"];
const URDU_LETTERS = /[ٹڈڑںےھگچپژہۃ]/u;
const URDU_WORDS = ["ہے", "کے", "میں", "اور", "نہیں", "کی", "کو", "سے", "ہیں", "نے", "لیے", "کیا", "تھا", "گیا", "ہوں"];
const ARABIC_WORDS = ["في", "من", "على", "إلى", "التي", "الذي", "لم", "أن", "هذا", "ما", "عن", "مع", "كان", "قد", "لا"];

function detectCore(raw: string): Detected | null {
  const text = raw.replace(/[\d\s\p{P}\p{S}]/gu, " ");
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length < 4) return null;
  const count = (re: RegExp) => letters.filter((c) => re.test(c)).length;
  const kana = count(/[\p{Script=Hiragana}\p{Script=Katakana}]/u), han = count(/\p{Script=Han}/u), latin = count(/\p{Script=Latin}/u), arabic = count(/\p{Script=Arabic}/u);
  const others = SCRIPTS.map(([code, re]) => [code, count(re)] as const);
  const nonLatinTotal = kana + han + arabic + others.reduce((s, [, n]) => s + n, 0);
  // Names and product words in Latin letters are common inside other scripts; only call it Latin text when it dominates.
  if (nonLatinTotal >= letters.length * 0.3 || latin === 0) {
    if (kana > 0 && kana >= han * 0.1) return { code: "ja", confidence: "high" };
    if (han > 0 && han >= Math.max(arabic, ...others.map(([, n]) => n))) return { code: "zh", confidence: "high" };
    const best = others.sort((a, b) => b[1] - a[1])[0];
    if (best[1] > arabic) return { code: best[0], confidence: "high" };
    if (arabic > 0) {
      const words = raw.split(/[\s\p{P}]+/u);
      const ur = words.filter((w) => URDU_WORDS.includes(w)).length + (URDU_LETTERS.test(raw) ? 2 : 0);
      const ar = words.filter((w) => ARABIC_WORDS.includes(w)).length;
      const fa = words.filter((w) => FA_WORDS.includes(w)).length;
      if (ur > ar && ur >= fa) return { code: "ur", confidence: ur >= 3 ? "high" : "low" };
      if (fa > ar && fa > 0) return { code: "fa", confidence: fa >= 3 ? "high" : "low" };
      return { code: "ar", confidence: "high" };
    }
  }
  // No Latin letters and none of the scripts above (Georgian, Armenian, Khmer …): not a language this detector knows. Say so instead of guessing English.
  if (latin === 0) return null;
  const words = raw.toLowerCase().split(/[^\p{L}']+/u).filter(Boolean);
  const diacritics = /[àâçéèêëîïôûùüÿœæñãõßğışöü]/.test(raw.toLowerCase());
  const viMarks = (raw.toLowerCase().match(VI_ONLY) ?? []).length;
  let best = { code: "en", n: 0 }, second = 0;
  for (const [code, list] of Object.entries(WORDS)) {
    const n = words.filter((w) => list.includes(w)).length + (code === "fr" && diacritics ? 1 : 0) + (code === "vi" && viMarks >= 2 ? 3 : 0);
    if (n > best.n) { second = best.n; best = { code, n }; } else if (n > second) second = n;
  }
  if (best.n === 0) return { code: "en", confidence: "low" };
  return { code: best.code, confidence: best.n >= 2 && best.n > second ? "high" : "low" };
}

/**
 * Detects the language and says how sure it is. Short or mixed text is reported with low confidence so the
 * interface can ask the person instead of showing a guess as fact.
 */
export function detectLanguage(raw: string): Detected | null {
  const found = detectCore(raw);
  if (!found) return null;
  const letters = (raw.replace(/[\d\s\p{P}\p{S}]/gu, "").match(/\p{L}/gu) ?? []);
  const mixed = mixedScripts(letters);
  const short = letters.length < 12;
  return { ...found, confidence: found.confidence === "high" && !mixed && !short ? "high" : "low", ...(mixed ? { mixed: true } : {}) };
}
