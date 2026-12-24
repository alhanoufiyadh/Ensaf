import { db } from "@/lib/db";
import { REMINDER_LEAD_MS } from "@/lib/deadline";
import { fmtDateTime } from "@/lib/format";
import { bi } from "@/lib/i18n/messages";

export async function sendDeadlineReminders(now = new Date()) {
  const dueWindow = { gt: now, lte: new Date(now.getTime() + REMINDER_LEAD_MS) };
  return db.$transaction(async (tx) => {
    const [requests, implementations, recipients] = await Promise.all([
      tx.infoRequest.findMany({ where: { status: "OPEN", dueDate: dueWindow }, include: { complaint: { select: { referenceNo: true } } } }),
      tx.complaint.findMany({ where: { status: "PENDING_IMPLEMENTATION", implementationDueDate: dueWindow }, select: { id: true, referenceNo: true, providerId: true, implementationDueDate: true } }),
      tx.user.findMany({ where: { isActive: true, role: { in: ["PROVIDER_REP", "DEPARTMENT_REP"] } }, select: { id: true, providerId: true, departmentId: true, role: true } }),
    ]);
    const candidates = [
      ...requests.flatMap((request) => recipients.filter((user) =>
        request.targetType === "DEPARTMENT" ? user.role === "DEPARTMENT_REP" && !!request.departmentId && user.departmentId === request.departmentId
          : user.role === "PROVIDER_REP" && !!request.providerId && user.providerId === request.providerId
      ).map((user) => ({
        key: `request:${request.id}:${user.id}:${request.dueDate.toISOString()}`,
        userId: user.id, title: bi("تقترب مهلة الإفادة", "A response deadline is approaching"), ref: request.complaint.referenceNo, date: request.dueDate,
        link: `/${user.role === "PROVIDER_REP" ? "provider" : "department"}/requests/${request.id}`,
      }))),
      ...implementations.flatMap((complaint) => recipients.filter((user) => user.role === "PROVIDER_REP" && user.providerId === complaint.providerId).map((user) => ({
        key: `implementation:${complaint.id}:${user.id}:${complaint.implementationDueDate!.toISOString()}`,
        userId: user.id, title: bi("تقترب مهلة تنفيذ القرار", "An implementation deadline is approaching"), ref: complaint.referenceNo, date: complaint.implementationDueDate!,
        link: `/provider/decisions/${complaint.id}`,
      }))),
    ];
    const existing = new Set((await tx.deadlineReminder.findMany({ where: { key: { in: candidates.map(({ key }) => key) } }, select: { key: true } })).map(({ key }) => key));
    const upcoming = candidates.filter(({ key }) => !existing.has(key));
    if (upcoming.length) {
      await tx.deadlineReminder.createMany({ data: upcoming.map(({ key }) => ({ key })) });
      await tx.notification.createMany({ data: upcoming.map(({ userId, title, ref, date, link }) => ({
        userId, title, body: bi(`الشكوى ${ref} · الموعد ${fmtDateTime(date)}.`, `Complaint ${ref} · due ${fmtDateTime(date, "en")}.`), link,
      })) });
    }
    return upcoming.length;
  });
}
