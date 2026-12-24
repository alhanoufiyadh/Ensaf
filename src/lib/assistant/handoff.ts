// Carries the text written in the public assistant into the complaint form, without retyping.
// It lives only in this browser tab's sessionStorage (cleared when the tab closes), is never sent to the server,
// is removed the moment the form takes it, and expires after 30 minutes. Nothing is stored for guests on any server.
const KEY = "ensaf.assistant.handoff";
const TTL_MS = 30 * 60 * 1000;

export function saveHandoff(text: string): boolean {
  try { sessionStorage.setItem(KEY, JSON.stringify({ t: text.slice(0, 3000), at: Date.now() })); return true; } catch { return false; }
}

/** Reads and removes the carried text. Returns null when there is none, it expired, or storage is unavailable. */
export function takeHandoff(now = Date.now()): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const j = JSON.parse(raw);
    return typeof j?.t === "string" && typeof j?.at === "number" && now - j.at <= TTL_MS && j.t.trim() ? j.t : null;
  } catch { return null; }
}
