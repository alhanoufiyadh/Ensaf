// Reports which AI-provider settings the app will find, WITHOUT printing any value (names, presence and length only).
// Also keeps a private copy of .env.local in backups/ (git-ignored) so an accidental overwrite can be undone.
// Usage: node scripts/check-env.mjs [--backup]
import { readFileSync, existsSync, mkdirSync, copyFileSync, chmodSync } from "node:fs";
const file = ".env.local";
if (!existsSync(file)) { console.log(".env.local is missing"); process.exit(1); }
const vars = {};
for (const line of readFileSync(file, "utf8").split("\n")) { const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/); if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const need = [["Groq key", ["GROQ_API_KEY"]], ["Cloudflare account", ["CF_ACCOUNT_ID", "CLOUDFLARE_ACCOUNT_ID"]], ["Cloudflare token", ["CF_API_TOKEN", "CLOUDFLARE_API_TOKEN"]]];
let bad = false;
for (const [label, names] of need) { const n = names.find((k) => vars[k]); console.log(`${label}: ${n ? `set as ${n} (length ${vars[n].length})` : "MISSING"}`); if (!n) bad = true; }
const unknown = Object.keys(vars).filter((k) => !need.flatMap((x) => x[1]).includes(k));
if (unknown.length) console.log("other variables present:", unknown.join(", "));
if (process.argv.includes("--backup")) { mkdirSync("backups", { recursive: true }); const to = `backups/env.local.${new Date().toISOString().slice(0, 10)}`; copyFileSync(file, to); chmodSync(to, 0o600); console.log("private copy saved to", to, "(git-ignored)"); }
process.exit(bad ? 1 : 0);
