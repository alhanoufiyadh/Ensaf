import { welcomeSeen } from "./welcome-state";
import { test } from "@playwright/test";

// Exploratory audit: with the site in English, which pieces of Arabic text appear in the internal workspaces?
test.use({ storageState: welcomeSeen, locale: "en-US" });
const ROLES: [string, string, string[]][] = [
  ["admin", "admin@ensaf.test", ["/admin", "/admin/complaints?tab=all", "/admin/complaints/1", "/admin/complaints/17", "/admin/workload", "/admin/reports", "/admin/early-warning", "/admin/audit", "/admin/users", "/admin/settings", "/admin/outbox"]],
  ["researcher", "fahad.q@ensaf.test", ["/researcher", "/researcher/complaints", "/researcher/complaints/17"]],
  ["department", "legal@ensaf.test", ["/department"]],
  ["provider", "rep@sahab-telecom.test", ["/provider", "/provider/requests", "/provider/decisions"]],
  ["committee", "committee.chair@ensaf.test", ["/committee", "/committee/complaints", "/committee/decisions"]],
];
test("collect Arabic text in English staff pages", async ({ page }) => {
  test.setTimeout(240_000);
  await page.context().addCookies([{ name: "ensaf_locale", value: "en", url: "http://localhost:3100" }]);
  const out: Record<string, string[]> = {};
  for (const [role, email, urls] of ROLES) {
    await page.context().clearCookies(); await page.context().addCookies([{ name: "ensaf_locale", value: "en", url: "http://localhost:3100" }]);
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill(email); await page.locator('input[name="password"]').fill("Ensaf@2026");
    await page.getByRole("button", { name: /Sign in/i }).first().click();
    try { await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 8000 }); } catch { out[role + " LOGIN"] = [page.url()]; continue; }
    for (const u of urls) {
      const r = await page.goto(u); if (!r || r.status() >= 400) { out[`${role} ${u}`] = ["HTTP " + r?.status()]; continue; }
      const found = await page.evaluate(() => {
        const o: string[] = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const t = (n.textContent ?? "").trim(); if (!t || !/[\u0600-\u06FF]/.test(t)) continue;
          const el = n.parentElement!; if (el.closest("script,style,textarea,input,option")) continue;
          const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") continue;
          o.push((el.getAttribute("dir") === "auto" || el.closest("[dir=auto]") ? "[auto] " : "") + t.slice(0, 70));
        }
        return o;
      });
      out[`${role} ${u}`] = [...new Set(found)].slice(0, 40);
    }
  }
  console.log("STAFF-AUDIT", JSON.stringify(out, null, 1));
});
