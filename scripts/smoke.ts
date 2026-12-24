/**
 * Smoke test: for one user per role, create a session directly in the DB and
 * GET every page that role can open. Fails on non-200 or an error marker.
 * Run against a running server: npx tsx scripts/smoke.ts [baseUrl]
 */
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = process.argv[2] ?? "http://localhost:3000";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PLAN: Record<string, (ids: any) => string[]> = {
  "admin@ensaf.test": (i) => ["/admin", "/admin?period=30", "/admin/complaints", "/admin/complaints?tab=all&overdue=1", `/admin/complaints/${i.underReview}`, `/admin/complaints/${i.decision}`, `/admin/complaints/${i.closed}`, `/admin/complaints/${i.rejected}`, "/notifications", "/profile",
    "/admin/workload", "/admin/reports", "/admin/reports?period=90", "/admin/users", "/admin/users/new", "/admin/users/1", "/admin/settings", "/admin/settings?tab=team", "/admin/audit", "/admin/audit?q=ENS-2026-000001", "/admin/outbox",
    `/print/complaints/${i.decision}`, `/print/decisions/${i.decision}`, "/api/reports/complaints.csv?group=all", "/api/reports/providers.csv", "/design-system"],
  "fahad.q@ensaf.test": (i) => ["/researcher", "/researcher/complaints", "/researcher/complaints?tab=all", ...i.fahadCases.map((x: number) => `/researcher/complaints/${x}`)],
  "legal@ensaf.test": (i) => ["/department", "/department?tab=all", ...i.legalReqs.map((x: number) => `/department/requests/${x}`)],
  "rep@sahab-telecom.test": (i) => ["/provider", "/provider/requests", "/provider/decisions", "/provider/decisions?tab=done", ...i.sahabReqs.map((x: number) => `/provider/requests/${x}`), ...i.sahabDecisions.map((x: number) => `/provider/decisions/${x}`)],
  "committee.chair@ensaf.test": (i) => ["/committee", "/committee/decisions", ...i.committee.map((x: number) => `/committee/complaints/${x}`)],
  "mohammed@example.test": (i) => ["/beneficiary", "/beneficiary/complaints", "/beneficiary/complaints/new", ...i.mine.map((x: number) => `/beneficiary/complaints/${x}`), ...i.mine.slice(0, 1).map((x: number) => `/beneficiary/complaints/${x}/submitted`)],
};

async function main() {
  const by = async (status: string) => (await db.complaint.findFirstOrThrow({ where: { status } })).id;
  const fahad = await db.user.findUniqueOrThrow({ where: { email: "fahad.q@ensaf.test" } });
  const legal = await db.user.findUniqueOrThrow({ where: { email: "legal@ensaf.test" } });
  const sahab = await db.user.findUniqueOrThrow({ where: { email: "rep@sahab-telecom.test" } });
  const mo = await db.user.findUniqueOrThrow({ where: { email: "mohammed@example.test" } });
  const ids = {
    underReview: await by("UNDER_REVIEW"), decision: await by("DECISION_ISSUED"), closed: await by("CLOSED"), rejected: await by("REJECTED"),
    fahadCases: (await db.complaint.findMany({ where: { researcherId: fahad.id }, select: { id: true } })).map((x) => x.id),
    legalReqs: (await db.infoRequest.findMany({ where: { departmentId: legal.departmentId }, select: { id: true } })).map((x) => x.id),
    sahabReqs: (await db.infoRequest.findMany({ where: { providerId: sahab.providerId }, select: { id: true } })).map((x) => x.id),
    sahabDecisions: (await db.complaint.findMany({ where: { providerId: sahab.providerId!, status: { in: ["PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"] }, decision: { outcome: { not: "DISMISSED" } } }, select: { id: true } })).map((x) => x.id),
    committee: (await db.complaint.findMany({ where: { OR: [{ status: "COMMITTEE_REVIEW" }, { decision: { isNot: null } }] }, select: { id: true }, take: 6 })).map((x) => x.id),
    mine: (await db.complaint.findMany({ where: { beneficiaryId: mo.id }, select: { id: true } })).map((x) => x.id),
  } as unknown as Record<string, number> & Record<string, number[]>;

  let failures = 0, total = 0;
  for (const [email, pages] of Object.entries(PLAN)) {
    const u = await db.user.findUniqueOrThrow({ where: { email } });
    const token = randomBytes(32).toString("base64url");
    const sid = createHash("sha256").update(token).digest("hex");
    await db.session.create({ data: { id: sid, userId: u.id, expiresAt: new Date(Date.now() + 3600_000), userAgent: "smoke" } });
    for (const p of pages(ids as never)) {
      total++;
      const res = await fetch(BASE + p, { headers: { cookie: `ensaf_session=${token}` }, redirect: "manual" });
      const html = await res.text();
      const bad = res.status !== 200 || /Application error|Unhandled Runtime Error|__next_error__/.test(html);
      if (bad) { failures++; console.log(`FAIL ${res.status} ${u.role} ${p}`); }
    }
    await db.session.delete({ where: { id: sid } });
  }
  console.log(`${total - failures}/${total} pages OK`);
  await db.$disconnect();
  process.exit(failures ? 1 : 0);
}
main();
