import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * Fresh, freshly seeded database and uploads for every E2E run.
 *
 * The suite builds its own database from the migrations and the seed instead of copying
 * prisma/ensaf.db, so record IDs used by the tests are always the seed's (1, 2, 3 …) and the
 * development database is never read or changed by a test run.
 */
function setup() {
  const root = path.resolve(__dirname, "..");
  const tmp = path.join(root, "tests/.tmp");
  mkdirSync(tmp, { recursive: true });
  // Only the previous run's throwaway copies under tests/.tmp are replaced.
  for (const f of ["e2e.db", "e2e.db-journal"]) rmSync(path.join(tmp, f), { force: true });
  rmSync(path.join(tmp, "uploads"), { recursive: true, force: true });
  const env = { ...process.env, DATABASE_URL: `file:${path.join(tmp, "e2e.db")}`, UPLOAD_DIR: path.join(tmp, "uploads") };
  const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { cwd: root, env, stdio: "inherit" });
  // Integration fixtures are disposable. Apply the same checked-in SQLite SQL
  // without depending on the Prisma schema engine to create the temporary file.
  const migrations = path.join(root, "prisma/migrations");
  for (const entry of readdirSync(migrations, { withFileTypes: true }).filter((entry) => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    execFileSync("sqlite3", ["-bail", path.join(tmp, "e2e.db")], { input: readFileSync(path.join(migrations, entry.name, "migration.sql")), stdio: ["pipe", "inherit", "inherit"] });
  }
  run("npx", ["tsx", "prisma/seed.ts"]);
}
setup();
console.log("[e2e] fresh database migrated and seeded in tests/.tmp");
