/**
 * Language tiers used by the complaint analysis.
 * - STATIC: the interface text is written into the project (instant, no quota).
 * - EXTENDED: keyword lists exist for reading the complaint locally, and the interface text is generated once from the
 *   static English text by the translation models and cached (generic text only, never complaint text).
 * - MORE: no keyword lists; the complaint is analysed after the person translates it, and the interface text is generated.
 */
export const ANALYSIS_LANGS = ["ar", "en", "ko", "zh", "ja", "hi", "ur", "fr"] as const;
export type AnalysisLang = (typeof ANALYSIS_LANGS)[number];
export const EXTENDED_LANGS = ["th", "vi", "id", "ru", "tr", "es", "bn", "fa", "de", "pt"] as const;
export type ExtendedLang = (typeof EXTENDED_LANGS)[number];
export const MORE_LANGS = ["it", "he", "el", "ta"] as const;
export type MoreLang = (typeof MORE_LANGS)[number];
/** Languages whose interface text can be generated on demand. */
export const GENERATED_LANGS = [...EXTENDED_LANGS, ...MORE_LANGS] as const;
export type GeneratedLang = ExtendedLang | MoreLang;

/** Each language written in itself, so a speaker can find theirs. */
export const NATIVE_NAME: Record<AnalysisLang | GeneratedLang, string> = {
  ar: "العربية", en: "English", ko: "한국어", zh: "中文", ja: "日本語", hi: "हिन्दी", ur: "اردو", fr: "Français",
  th: "ไทย", vi: "Tiếng Việt", id: "Bahasa Indonesia", ru: "Русский", tr: "Türkçe", es: "Español", bn: "বাংলা", fa: "فارسی", de: "Deutsch", pt: "Português",
  it: "Italiano", he: "עברית", el: "Ελληνικά", ta: "தமிழ்",
};

export const isAnalysisLang = (code: string | null | undefined): code is AnalysisLang => !!code && (ANALYSIS_LANGS as readonly string[]).includes(code);
export const isGeneratedLang = (code: string | null | undefined): code is GeneratedLang => !!code && (GENERATED_LANGS as readonly string[]).includes(code);
export const isExtendedLang = (code: string | null | undefined): code is ExtendedLang => !!code && (EXTENDED_LANGS as readonly string[]).includes(code);
export const hasNativeName = (code: string | null | undefined): code is AnalysisLang | GeneratedLang => isAnalysisLang(code) || isGeneratedLang(code);
export const dirOf = (code: string | null | undefined): "rtl" | "ltr" => (code === "ar" || code === "ur" || code === "he" || code === "fa" ? "rtl" : "ltr");

/** Codes the server accepts as a beneficiary-corrected source language (every language the detector can return). */
export const SOURCE_CODES = new Set<string>([...ANALYSIS_LANGS, ...GENERATED_LANGS]);
