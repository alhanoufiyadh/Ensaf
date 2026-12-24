// Adds the fourth fictional committee member to an EXISTING database. Additive and idempotent; never wipes or reseeds.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
async function main() {
  const email = "noura.q@ensaf.test";
  if (await db.user.findUnique({ where: { email } })) { console.log("already present"); return; }
  const u = await db.user.create({ data: { fullName: "أ. نورة بنت فهد القحطاني", email, mobile: "0550000044", role: "COMMITTEE_MEMBER", jobTitle: "عضو اللجنة — مالية", passwordHash: await bcrypt.hash("Ensaf@2026", 10) } });
  console.log("created user id", u.id);
}
main().finally(() => db.$disconnect());
