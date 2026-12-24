// A local stand-in for both AI providers (Groq and Cloudflare), used only by automated tests. It returns fixed fictional
// translations that keep the numbers, names and placeholders of the input, so the product's own checks still run. No network access.
// POST /control {"groq":200|429|500,"cloudflare":200|429|500} sets what each provider answers; GET /calls counts requests per provider.
import http from "node:http";
const tokens = (s) => [...s.matchAll(/ZZ[A-Z]+\d+ZZ|\d[\d.,:/-]*(?:\s?SAR)?/g)].map((m) => m[0].trim());
const names = (s) => [...new Set([...s.matchAll(/[A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+)*/g)].map((m) => m[0]))].filter((n) => n.length > 2);
const state = { groq: 200, cloudflare: 200 }, calls = { groq: 0, cloudflare: 0 };
let lastExplain = null;
function translation(sys, user) {
  const ex = sys.match(/Translate the official request below into (\w+)/);
  if (ex) { // explanation of an official request: keeps numbers and placeholders; "DROPNUM" simulates a model that loses a date
    lastExplain = user;
    return /DROPNUM/.test(user) ? `[MOCK ${ex[1]}] without the figures` : `[MOCK ${ex[1]}] ${tokens(user).join(" ، ")}`;
  }
  const m = sys.match(/Translate the complaint into (Arabic|English)/);
  if (!m) return null;
  const body = (user.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? user), hasTitle = /<title>/.test(user);
  const num = tokens(body).join(" ، "), nm = names(body).join(" "), ar = m[1] === "Arabic";
  const text = ar ? `تم خصم المبلغ مرتين (${num}) ${nm ? "من " + nm + " " : ""}ريال. أرجو مراجعة الفاتورة. أرجو استرداد المبلغ.` : `${nm || "The provider"} charged the amount twice (${num}). Please review the invoice. Please refund the amount.`;
  return `${hasTitle ? `<title>${ar ? "خصم مكرر للرسوم" : "Duplicate charge"}</title>\n` : ""}<description>${text}</description>`;
}
http.createServer((req, res) => {
  const json = (code, o, h = {}) => { res.writeHead(code, { "Content-Type": "application/json", ...h }); res.end(JSON.stringify(o)); };
  if (req.url === "/health") { res.end("ok"); return; }
  if (req.url === "/calls") return json(200, calls);
  if (req.url === "/last-explain") return json(200, { text: lastExplain });
  let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
    let j = {}; try { j = JSON.parse(raw || "{}"); } catch { return json(400, {}); }
    if (req.url === "/control") { Object.assign(state, j); if (j.reset) { calls.groq = 0; calls.cloudflare = 0; } return json(200, { state, calls }); }
    const isGroq = req.url.startsWith("/openai/v1/"), p = isGroq ? "groq" : "cloudflare";
    calls[p]++;
    if (state[p] !== 200) return json(state[p], isGroq ? { error: { code: "rate_limit_exceeded", message: "mock" } } : { success: false, errors: [{ code: 4006, message: "mock daily allocation (00000000-0000-0000-0000-000000000000)" }] }, state[p] === 429 ? { "retry-after": "1" } : {});
    const out = translation(String(j.messages?.[0]?.content ?? ""), String(j.messages?.[1]?.content ?? ""));
    if (out === null) return json(503, { success: false, error: { message: "mock: only complaint translation is simulated" } });
    const usage = { prompt_tokens: 300, completion_tokens: 160 };
    json(200, isGroq ? { choices: [{ message: { content: out } }], usage } : { success: true, result: { response: out, usage } });
  });
}).listen(3199, "127.0.0.1");
