import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";

/** Integration tests run against a throwaway COPY of the seeded database, never the real one. */
export default function setup() {
  const src = path.resolve(__dirname, "../prisma/ensaf.db");
  if (!existsSync(src)) throw new Error("prisma/ensaf.db not found — run `npx prisma migrate dev && npm run db:seed` first.");
  const dir = path.resolve(__dirname, ".tmp");
  mkdirSync(dir, { recursive: true });
  copyFileSync(src, path.join(dir, "test.db"));
}
