import "server-only";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, THEME_COOKIE, translator, type Locale, type Theme } from "./preferences";

export async function getPreferences(): Promise<{ locale: Locale; theme: Theme }> {
  const jar = await cookies();
  return {
    locale: jar.get(LOCALE_COOKIE)?.value === "en" ? "en" : "ar",
    theme: jar.get(THEME_COOKIE)?.value === "dark" ? "dark" : "light",
  };
}

export async function getTranslator() {
  return translator((await getPreferences()).locale);
}
