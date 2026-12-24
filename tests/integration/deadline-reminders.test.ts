import { describe, expect, it } from "vitest";
import { db } from "../../src/lib/db";
import { sendDeadlineReminders } from "../../src/server/services/deadline-reminders";

describe("proactive reminders", () => {
  it("sends one notice to the responsible provider and none to other providers", async () => {
    const original = await db.infoRequest.findFirstOrThrow({ where: { targetType: "PROVIDER", providerId: { not: null } } });
    const marker = await db.infoRequest.create({ data: {
      complaintId: original.complaintId, requestedById: original.requestedById, targetType: "PROVIDER",
      providerId: original.providerId, question: "اختبار التذكير", dueDate: new Date(Date.now() + 60 * 60 * 1000),
    } });
    const link = `/provider/requests/${marker.id}`;
    try {
      const recipients = await db.user.findMany({ where: { isActive: true, role: "PROVIDER_REP", providerId: original.providerId }, orderBy: { id: "asc" }, select: { id: true } });
      expect(recipients.length).toBeGreaterThan(0);
      await sendDeadlineReminders();
      await sendDeadlineReminders();
      const notifications = await db.notification.findMany({ where: { link }, orderBy: { userId: "asc" }, select: { userId: true } });
      expect(notifications.map(({ userId }) => userId)).toEqual(recipients.map(({ id }) => id));
    } finally {
      await db.notification.deleteMany({ where: { link } });
      await db.deadlineReminder.deleteMany({ where: { key: { startsWith: `request:${marker.id}:` } } });
      await db.infoRequest.delete({ where: { id: marker.id } });
    }
  });
});
