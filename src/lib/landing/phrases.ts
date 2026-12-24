// "Your language is no barrier" in every language the platform reads, written out once. Decorative: nothing here calls a
// service. Arabic and English are the reviewed wording; the others were written by the project team and need review by
// native speakers before production use. Each language is written in itself.
export type Phrase = { code: string; text: string; dir: "rtl" | "ltr" };
export const PHRASES: Phrase[] = [
  { code: "ar", text: "لغتك ليست عائقًا", dir: "rtl" },
  { code: "en", text: "Your language is no barrier", dir: "ltr" },
  { code: "ja", text: "言葉の壁はありません", dir: "ltr" },
  { code: "ko", text: "언어는 장벽이 아닙니다", dir: "ltr" },
  { code: "zh", text: "语言不再是障碍", dir: "ltr" },
  { code: "hi", text: "भाषा कोई बाधा नहीं", dir: "ltr" },
  { code: "ur", text: "زبان کوئی رکاوٹ نہیں", dir: "rtl" },
  { code: "fr", text: "Votre langue n’est pas un obstacle", dir: "ltr" },
  { code: "th", text: "ภาษาไม่ใช่อุปสรรค", dir: "ltr" },
  { code: "es", text: "Tu idioma no es una barrera", dir: "ltr" },
  { code: "tr", text: "Diliniz bir engel değil", dir: "ltr" },
  { code: "ru", text: "Язык — не преграда", dir: "ltr" },
  { code: "bn", text: "ভাষা কোনো বাধা নয়", dir: "ltr" },
  { code: "id", text: "Bahasa bukan penghalang", dir: "ltr" },
  { code: "vi", text: "Ngôn ngữ không phải là rào cản", dir: "ltr" },
  { code: "de", text: "Ihre Sprache ist kein Hindernis", dir: "ltr" },
];
/** Large translucent letters drifting behind the phrase: one per writing system. */
export const GLYPHS: { ch: string; code: string }[] = [
  { ch: "ع", code: "ar" }, { ch: "A", code: "en" }, { ch: "文", code: "zh" }, { ch: "あ", code: "ja" }, { ch: "अ", code: "hi" }, { ch: "ก", code: "th" }, { ch: "Я", code: "ru" }, { ch: "한", code: "ko" },
];
