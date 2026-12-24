import { lengthRatioWarning, missingNames, missingNumbers, refundDropped, scriptMatches, strayLatin } from "./check";
import { maskSensitive } from "./mask";

/**
 * Warnings about a translation, computed from the text as it stands. They are run again on every edit (in the browser,
 * with no request), so a warning disappears once the beneficiary has fixed what it pointed at and a new one appears
 * if an edit breaks something.
 */
export type Warnings = {
  n: string[]; id: string[]; names: string[]; stray: string[]; refund: boolean; len: "short" | "long" | null; partial: boolean;
  /** title only: foreign words the model slipped in, a title still partly in another language, a title much shorter than the original */
  tStray: string[]; tPartial: boolean; tShort: boolean;
};
export const NO_WARNINGS: Warnings = { n: [], id: [], names: [], stray: [], refund: false, len: null, partial: false, tStray: [], tPartial: false, tShort: false };

const dense = (s: string) => s.length + 1.5 * (s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0);

/** Checks that apply to a title on its own, so a good description cannot hide a broken title. */
export function titleChecks(srcTitle: string, title: string, target: "ar" | "en"): { stray: string[]; partial: boolean; short: boolean } {
  const out = title.trim();
  if (!out) return { stray: [], partial: false, short: false };
  const letters = out.match(/\p{L}/gu) ?? [];
  const inTarget = (c: string) => (target === "ar" ? /\p{Script=Arabic}/u : /\p{Script=Latin}/u).test(c);
  const foreignScript = letters.filter((c) => !/\p{Script=Arabic}|\p{Script=Latin}/u.test(c)).length; // Hangul, Thai, Cyrillic … left in the title
  const targetShare = letters.length ? letters.filter(inTarget).length / letters.length : 1;
  // A brand written in Latin inside an Arabic title is fine, so Arabic titles only fail when the target script is clearly a minority.
  const partial = foreignScript >= 2 || (target === "ar" ? targetShare < 0.3 : targetShare < 0.7) || (target === "en" && !scriptMatches(out, "en") && targetShare < 0.85 && foreignScript > 0);
  const stray = target === "ar" ? strayLatin(srcTitle, out) : [];
  const src = dense(srcTitle.trim());
  const short = src >= 14 && dense(out) < src * 0.35;
  return { stray, partial, short };
}

export function revalidate(input: { srcText: string; srcTitle?: string; text: string; title?: string; target: "ar" | "en"; lang?: string | null }): Warnings {
  const { srcText, text, target } = input;
  const srcTitle = input.srcTitle ?? "";
  const title = input.title ?? "";
  const sourceAll = srcTitle ? `${srcTitle} ${srcText}` : srcText;
  const all = title ? `${title} ${text}` : text;
  const flat = all.replace(/\s+/g, "");
  const ids = Object.values(maskSensitive(sourceAll).map).filter((v) => !flat.includes(v.replace(/\s+/g, "")));
  const t = srcTitle && title ? titleChecks(srcTitle, title, target) : { stray: [], partial: false, short: false };
  const ratio = text.trim() ? lengthRatioWarning(srcText, text) : null;
  return {
    n: missingNumbers(sourceAll, all), id: ids, names: missingNames(sourceAll, all, input.lang), stray: target === "ar" ? strayLatin(sourceAll, all) : [],
    refund: !!text.trim() && refundDropped(srcText, text), len: ratio, partial: !!text.trim() && !scriptMatches(text, target),
    tStray: t.stray, tPartial: t.partial, tShort: t.short,
  };
}
