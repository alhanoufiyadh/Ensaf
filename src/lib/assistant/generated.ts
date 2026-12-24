// Interface text for the analysis panel in languages that have no hand-written dictionary. It is produced once from
// the English dictionary by the translation models, checked line by line, and cached on the server. Only the fixed,
// generic English labels are ever sent, never a complaint. The classification, the completeness score and the internal
// codes do not depend on it.
import { DICTIONARY, type Dict } from "./dictionary";

export type Flat = Record<string, string>;

export function flatten(d: Dict = DICTIONARY.en): Flat {
  const out: Flat = {};
  const walk = (v: unknown, path: string) => {
    if (typeof v === "string") out[path] = v;
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(d, "");
  return out;
}

/** Keys in a fixed order: the numbers sent to the model refer to this order. */
export const KEYS = Object.keys(flatten());

export function inflate(flat: Flat): Dict {
  const root: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(flat)) {
    const parts = path.split(".");
    let cur = root;
    for (const p of parts.slice(0, -1)) cur = (cur[p] ??= {}) as Record<string, unknown>;
    cur[parts[parts.length - 1]] = value;
  }
  return root as Dict;
}

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
const SCRIPT: Record<string, RegExp> = {
  th: /\p{Script=Thai}/u, ru: /\p{Script=Cyrillic}/u, bn: /\p{Script=Bengali}/u, fa: /\p{Script=Arabic}/u, he: /\p{Script=Hebrew}/u, el: /\p{Script=Greek}/u, ta: /\p{Script=Tamil}/u,
};
const ENGLISH_NAME: Record<string, string> = { th: "Thai", vi: "Vietnamese", id: "Indonesian", ru: "Russian", tr: "Turkish", es: "Spanish", bn: "Bengali", fa: "Persian (Farsi)", de: "German", pt: "Portuguese", it: "Italian", he: "Hebrew", el: "Greek", ta: "Tamil" };

export const englishName = (code: string) => ENGLISH_NAME[code];
export const requestPrompt = (code: string) => `You translate the interface labels of a government complaints platform from English into ${ENGLISH_NAME[code]}.
Each input line is "number|English text". Reply with the same lines: the same number, a vertical bar, then the ${ENGLISH_NAME[code]} text.
Rules: one line in, one line out, nothing else. Keep placeholders such as {w}, {x} and {n} exactly as they are. Keep the symbols “ ” → ( ) and the number of sentences. Use a clear, polite, formal tone suited to members of the public. Do not explain, shorten or add anything.`;
/** The numbered English lines of one slice of the dictionary (the numbers are global, so slices can be answered separately and joined). */
export const requestBody = (from = 0, to = KEYS.length) => KEYS.slice(from, to).map((k, i) => `${from + i}|${flatten()[k]}`).join("\n");

/** Reads the model's reply. A line that is missing, empty, lost a placeholder, or is in the wrong script falls back to the English text and is counted. */
export function parseReply(reply: string, code: string): { flat: Flat; filled: number } {
  const en = flatten();
  const got = new Map<number, string>();
  for (const line of reply.split(/\r?\n/)) {
    const m = line.match(/^\s*(\d+)\s*\|\s*(.+?)\s*$/);
    if (m) got.set(Number(m[1]), m[2]);
  }
  const flat: Flat = {};
  let filled = 0;
  KEYS.forEach((k, i) => {
    const v = got.get(i);
    const okScript = !SCRIPT[code] || SCRIPT[code].test(v ?? "");
    const ok = !!v && placeholders(v) === placeholders(en[k]) && okScript && v.length <= en[k].length * 6 + 20;
    flat[k] = ok ? v! : en[k];
    if (!ok) filled++;
  });
  return { flat, filled };
}
