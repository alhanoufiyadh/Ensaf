/**
 * Replaces personal identifiers with neutral placeholders before text leaves the server for
 * translation, then restores them. Amounts, dates, reference and ticket numbers are NOT masked:
 * the translation must preserve those, and a verification step checks that it did.
 */
const toWestern = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

const RULES: { kind: string; re: RegExp }[] = [
  { kind: "EMAIL", re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { kind: "IBAN", re: /\bSA\d{2}[\s]?(?:\d{4}[\s]?){4,5}\d{0,2}\b/gi },
  { kind: "CARD", re: /(?<![\d٠-٩۰-۹])(?:[\d٠-٩۰-۹][ -]?){13,19}(?![\d٠-٩۰-۹])/g },
  { kind: "PHONE", re: /(?<![\d٠-٩۰-۹])(?:\+?966|00966)?[ -]?0?[5٥][\d٠-٩ -]{8,11}(?![\d٠-٩۰-۹])/g },
  { kind: "NID", re: /(?<![\d٠-٩۰-۹])[12١٢][\d٠-٩]{9}(?![\d٠-٩۰-۹])/g },
];

export type Masked = { text: string; map: Record<string, string> };

export function maskSensitive(input: string): Masked {
  const map: Record<string, string> = {};
  let n = 0, text = input;
  for (const { kind, re } of RULES) {
    text = text.replace(re, (m) => {
      // A phone-shaped or card-shaped match must really be digits-only once separators are removed.
      const digits = toWestern(m).replace(/\D/g, "");
      if (kind === "PHONE" && (digits.length < 9 || digits.length > 13)) return m;
      if (kind === "CARD" && digits.length < 13) return m;
      const key = `ZZ${kind}${++n}ZZ`;
      map[key] = m;
      return key;
    });
  }
  return { text, map };
}

/** Puts the original identifiers back. `lost` lists placeholders the translation dropped (their text is appended in `unmasked` is not done: the caller warns instead). */
export function restoreSensitive(output: string, map: Record<string, string>) {
  let text = output;
  const lost: string[] = [];
  for (const [key, value] of Object.entries(map)) {
    if (text.includes(key)) text = text.split(key).join(value);
    else lost.push(value);
  }
  return { text, lost };
}
