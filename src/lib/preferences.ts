export type Locale = "ar" | "en";
export type Theme = "light" | "dark";

export const LOCALE_COOKIE = "ensaf_locale";
export const THEME_COOKIE = "ensaf_theme";

export function translator(locale: Locale) {
  return (arabic: string, english: string) => locale === "en" ? english : arabic;
}
