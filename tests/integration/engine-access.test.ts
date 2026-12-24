import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { applyTransition, DomainError } from "@/server/workflow/engine";
import { complaintScope, canDownloadAttachment } from "@/server/access";
import type { SessionUser } from "@/server/auth/session";
import type { Role } from "@/lib/constants";

// Runs against tests/.tmp/test.db (a copy of the seeded DB), see tests/global-setup.ts.
afterAll(() => db.$disconnect());

const asSession = async (email: string): Promise<SessionUser> => {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, fullName: u.fullName, fullNameEn: u.fullNameEn, email: u.email, mobile: u.mobile, role: u.role as Role, teamId: u.teamId, departmentId: u.departmentId, providerId: u.providerId, orgName: null, orgNameEn: null };
};

describe("workflow engine (BR-LC-01..03)", () => {
  it("applies a valid transition and writes history + audit in the same transaction", async () => {
    const admin = await asSession("admin@ensaf.test");
    const c = await db.complaint.findFirstOrThrow({ where: { status: "SUBMITTED" } });
    const [h0, a0] = await Promise.all([db.statusHistory.count({ where: { complaintId: c.id } }), db.auditLog.count({ where: { entityType: "Complaint", entityId: String(c.id) } })]);
    await db.$transaction((tx) => applyTransition(tx, { complaintId: c.id, key: "T2_START_SCREENING", actorRole: "ADMIN", actorId: admin.id }));
    const after = await db.complaint.findUniqueOrThrow({ where: { id: c.id } });
    expect(after.status).toBe("UNDER_REVIEW");
    expect(await db.statusHistory.count({ where: { complaintId: c.id } })).toBe(h0 + 1);
    expect(await db.auditLog.count({ where: { entityType: "Complaint", entityId: String(c.id) } })).toBe(a0 + 1);
  });

  it("refuses an invalid transition and changes nothing", async () => {
    const admin = await asSession("admin@ensaf.test");
    const c = await db.complaint.findFirstOrThrow({ where: { status: "CLOSED" } });
    const h0 = await db.statusHistory.count({ where: { complaintId: c.id } });
    await expect(db.$transaction((tx) => applyTransition(tx, { complaintId: c.id, key: "T2_START_SCREENING", actorRole: "ADMIN", actorId: admin.id }))).rejects.toBeInstanceOf(DomainError);
    expect((await db.complaint.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("CLOSED");
    expect(await db.statusHistory.count({ where: { complaintId: c.id } })).toBe(h0);
  });

  it("requires a reason of at least 10 characters for rejection", async () => {
    const admin = await asSession("admin@ensaf.test");
    const c = await db.complaint.findFirstOrThrow({ where: { status: "UNDER_REVIEW" } });
    await expect(db.$transaction((tx) => applyTransition(tx, { complaintId: c.id, key: "T3_REJECT", actorRole: "ADMIN", actorId: admin.id, comment: "قصير" }))).rejects.toThrow(/السبب/);
    expect((await db.complaint.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("UNDER_REVIEW");
  });

  it("rolls back everything when a later step in the transaction fails", async () => {
    const admin = await asSession("admin@ensaf.test");
    const c = await db.complaint.findFirstOrThrow({ where: { status: "SUBMITTED" } });
    await expect(db.$transaction(async (tx) => {
      await applyTransition(tx, { complaintId: c.id, key: "T2_START_SCREENING", actorRole: "ADMIN", actorId: admin.id });
      throw new Error("simulated failure after the status change");
    })).rejects.toThrow();
    expect((await db.complaint.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("SUBMITTED");
  });

  it("second of two concurrent identical transitions is rejected (no double processing)", async () => {
    const admin = await asSession("admin@ensaf.test");
    const c = await db.complaint.findFirstOrThrow({ where: { status: "SUBMITTED" } });
    const run = () => db.$transaction((tx) => applyTransition(tx, { complaintId: c.id, key: "T2_START_SCREENING", actorRole: "ADMIN", actorId: admin.id }));
    const results = await Promise.allSettled([run(), run()]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.statusHistory.count({ where: { complaintId: c.id, toStatus: "UNDER_REVIEW" } })).toBe(1);
  });
});

describe("object-level access (BR-PRV, NFR security)", () => {
  const visible = async (u: SessionUser) => (await db.complaint.findMany({ where: complaintScope(u), select: { id: true, beneficiaryId: true, providerId: true, researcherId: true } }));

  it("a beneficiary sees only their own complaints", async () => {
    const u = await asSession("mohammed@example.test");
    const rows = await visible(u);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.beneficiaryId === u.id)).toBe(true);
  });

  it("a researcher sees only complaints assigned to them", async () => {
    const u = await asSession("fahad.q@ensaf.test");
    const rows = await visible(u);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.researcherId === u.id)).toBe(true);
  });

  it("a provider rep never sees another provider's complaints", async () => {
    const u = await asSession("rep@sahab-telecom.test");
    const rows = await visible(u);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.providerId === u.providerId)).toBe(true);
  });

  it("a provider rep cannot open a complaint that only has a request to a department", async () => {
    const u = await asSession("rep@sahab-telecom.test");
    const other = await db.complaint.findFirst({ where: { providerId: u.providerId!, infoRequests: { none: { providerId: u.providerId } }, status: { in: ["SUBMITTED", "UNDER_REVIEW", "ASSIGNED"] } } });
    if (other) expect((await visible(u)).some((r) => r.id === other.id)).toBe(false);
  });

  it("a department rep sees only complaints with a request to their department", async () => {
    const u = await asSession("legal@ensaf.test");
    const ids = (await visible(u)).map((r) => r.id);
    const allowed = (await db.infoRequest.findMany({ where: { departmentId: u.departmentId }, select: { complaintId: true } })).map((r) => r.complaintId);
    expect(ids.every((id) => allowed.includes(id))).toBe(true);
  });

  it("a beneficiary cannot download another beneficiary's attachment", async () => {
    const u = await asSession("mohammed@example.test");
    const foreign = await db.attachment.findFirstOrThrow({ where: { complaint: { beneficiaryId: { not: u.id } } } });
    expect(await canDownloadAttachment(u, foreign.id)).toBeNull();
  });

  it("a beneficiary cannot download internal response files on their own complaint", async () => {
    const u = await asSession("mohammed@example.test");
    const internal = await db.attachment.findFirst({ where: { complaint: { beneficiaryId: u.id }, context: { not: "COMPLAINT" } } });
    if (internal) expect(await canDownloadAttachment(u, internal.id)).toBeNull();
  });
});
