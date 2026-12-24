/** Accept only same-origin application paths and reject browser-normalized separators. */
export function localReturnPath(value: string): string | null {
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\s\x00-\x1f\x7f]/.test(value)) return null;
  const base = "https://ensaf.invalid";
  try {
    const target = new URL(value, base);
    return target.origin === base ? value : null;
  } catch { return null; }
}
