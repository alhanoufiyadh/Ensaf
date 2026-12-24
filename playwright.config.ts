import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { testPort as PORT, welcomeSeen } from "./tests/e2e/welcome-state";

/**
 * E2E runs a PRODUCTION build on port 3100 against its own freshly migrated and seeded DB
 * and uploads (tests/.tmp/e2e.db, tests/.tmp/uploads; see scripts/e2e-prepare.ts), so the
 * dev database is never touched and record IDs are always the seed's.
 * Browsers live in .playwright-browsers (inside the project).
 */
process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.resolve(__dirname, ".playwright-browsers");
const hosted = process.env.ENSAF_E2E_HOSTED === "true";
const env = {
  ENSAF_HOSTED: String(hosted),
  NEXT_DIST_DIR: ".next-e2e",
  DATABASE_URL: `file:${path.resolve(__dirname, "tests/.tmp/e2e.db")}`,
  UPLOAD_DIR: "tests/.tmp/uploads",
  DEMO_SHOW_OTP: "true",
  SESSION_HOURS: "8",
  // Every E2E request comes from one address; the limiter has its own unit test.
  RATE_LIMIT_DISABLED: "true",
  // Regression tests never call the real translation service: a local fake answers instead (see tests/mock-translation-service.mjs).
  CF_API_BASE: "http://127.0.0.1:3199/client/v4",
  GROQ_API_BASE: "http://127.0.0.1:3199/openai/v1",
  GROQ_API_KEY: "test-groq-key",
  JUDGE_PASS_SECRET: "e2e-judge-pass-secret-0123456789abcdef",
  JUDGE_MEDIA_DIR: "tests/fixtures/judges-media",
  JUDGE_CODE_HASHES: "$2b$10$2P4acY8xcA5ob9E9619u8.RVh4f.kq.qWXOV4.DkbvL1vGEk.CTji",
  PROVIDER_PAUSE_CAP_S: "1", // a refused provider is paused for at most a second in tests, so tests do not affect each other
  CF_ACCOUNT_ID: "test-account",
  CF_API_TOKEN: "test-token",
};
Object.assign(process.env, { E2E_DATABASE_URL: env.DATABASE_URL });

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  // Most tests start as returning visitors; welcome.spec.ts checks the first-visit dialog.
  use: { storageState: welcomeSeen, baseURL: `http://localhost:${PORT}`, actionTimeout: 15_000, navigationTimeout: 30_000, locale: "ar-SA", timezoneId: "Asia/Riyadh", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: hosted ? [{ name: "hosted", use: { ...devices["Desktop Chrome"] }, testMatch: /(?:hosted|judges)\.spec/ }] : [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /(?:mobile|hosted|judges)\.spec/ },
    ...(process.env.TEST_WEBKIT === "true" ? [{ name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: /refinement\.spec/ }] : []),
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec/ },
  ],
  webServer: [{
    command: "node tests/mock-translation-service.mjs",
    url: "http://127.0.0.1:3199/health",
    reuseExistingServer: false,
  }, {
    command: `npx tsx scripts/e2e-prepare.ts && npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env,
  }],
});
