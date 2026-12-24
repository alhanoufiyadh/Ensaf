// Adds the fictional Japanese visitor demo persona to an EXISTING database without touching anything else.
// Safe to run twice (it does nothing if the account exists). Never wipes, resets or reseeds.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
async function main() {
  const email = "yuki.tanaka@example.test";
  if (await db.user.findUnique({ where: { email } })) { console.log("already present"); return; }
  const u = await db.user.create({ data: {
    fullName: "Yuki Tanaka", fullNameEn: "Yuki Tanaka", email, mobile: "0551000011", role: "BENEFICIARY",
    identityType: "PASSPORT", identityNumber: "TK0000123", isVisitor: true, passwordHash: await bcrypt.hash("Ensaf@2026", 10),
  } });
  console.log("created user id", u.id);
}
main().finally(() => db.$disconnect());
