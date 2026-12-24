import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

// Runs the persistence checks against the PUBLIC deployment (no local server is started).
// PUBLIC_URL is the tunnel address; PUBLIC_DB is the database file the public server has open.
process.env.PUBLIC_DB ??= `file:${path.resolve(__dirname, "prisma/ensaf.db")}`;
export default defineConfig({
  testDir: "tests/persistence",
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: "line",
  use: { baseURL: process.env.PUBLIC_URL, locale: "ar-SA", timezoneId: "Asia/Riyadh", viewport: { width: 1440, height: 900 }, trace: "off", screenshot: "only-on-failure" },
  projects: [{ name: "public", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
