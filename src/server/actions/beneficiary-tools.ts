"use server";

import { bi } from "@/lib/i18n/messages";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { actionUser } from "@/server/auth/guards";
import { similarComplaintText } from "@/lib/complaint-assistance";
import { runAction, type ActionState } from "@/lib/action";

const positiveId = z.coerce.number().int().positive();
const draftFields = z.object({
  sector: z.string().max(15).optional(),
  providerId: z.string().max(12).optional(),
  categoryId: z.string().max(12).optional(),
  subject: z.string().max(150).optional(),
  description: z.string().max(3000).optional(),
  incidentDate: z.string().max(10).optional(),
  providerReference: z.string().max(60).optional(),
  /** Serialised translation state (original snapshot, translation, language, target, approval). Only the signed-in beneficiary's own draft. */
  tr: z.string().max(14000).optional(),
});

export async function possibleDuplicates(provider: string, category: string, description: string) {
  const me = await actionUser("BENEFICIARY");
  const parsed = z.object({ provider: positiveId, category: positiveId, description: z.string().min(30).max(3000) }).safeParse({ provider, category, description });
  if (!parsed.success) return [];
  const rows = await db.complaint.findMany({
    where: { beneficiaryId: me.id, providerId: parsed.data.provider, categoryId: parsed.data.category, submittedAt: { gte: new Date(Date.now() - 90 * 86400000) } },
    select: { id: true, referenceNo: true, description: true },
    orderBy: { submittedAt: "desc" },
    take: 30,
  });
  return rows.filter((row) => similarComplaintText(description, row.description)).slice(0, 3).map(({ id, referenceNo }) => ({ id, referenceNo }));
}

export async function saveComplaintDraft(input: unknown, revision: number) {
  const me = await actionUser("BENEFICIARY");
  const parsed = draftFields.nullable().safeParse(input);
  if (!parsed.success || !Number.isSafeInteger(revision) || revision < 0) return null;
  const fields = parsed.data === null ? null : JSON.stringify(parsed.data);
  try {
    const result = revision === 0
      ? await db.complaintDraft.create({ data: { userId: me.id, fields }, select: { revision: true, updatedAt: true } })
      : await db.complaintDraft.update({
        where: { userId: me.id, revision }, data: { fields, revision: { increment: 1 } },
        select: { revision: true, updatedAt: true },
      });
    return { revision: result.revision, updatedAt: result.updatedAt.toISOString() };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2025"].includes(error.code)) return null;
    throw error;
  }
}

export async function submitSatisfaction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("BENEFICIARY");
    const { complaintId, rating, feedback } = z.object({
      complaintId: positiveId, rating: z.coerce.number().int().min(1).max(5), feedback: z.string().trim().max(1000),
    }).parse(Object.fromEntries(fd));
    const closed = await db.complaint.findFirst({ where: { id: complaintId, beneficiaryId: me.id, status: "CLOSED" }, select: { id: true } });
    if (!closed) return { error: bi("يمكن تقييم شكواك بعد إغلاقها.", "You can rate your complaint once it is closed.") };
    try {
      await db.complaintSatisfaction.create({ data: { complaintId, rating, feedback: feedback || null } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: bi("سبق تسجيل تقييمك لهذه الشكوى.", "You have already rated this complaint.") };
      throw error;
    }
    return { ok: true, message: bi("شكرًا لك. تم تسجيل تقييمك.", "Thank you. Your feedback was recorded.") };
  });
}
