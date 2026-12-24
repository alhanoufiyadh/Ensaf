import { defineConfig } from "vitest/config";
import path from "node:path";

// Opt-in live checks that call real services (kept out of the default test run so they never use free-plan quota by accident).
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/stubs/empty.ts") } },
  test: { include: ["tests/live/**/*.test.ts"], fileParallelism: false, testTimeout: 60000 },
});
