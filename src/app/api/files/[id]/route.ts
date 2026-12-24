import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { canDownloadAttachment } from "@/server/access";
import { readStoredFile } from "@/server/services/files";
import { db } from "@/lib/db";
import { audit } from "@/server/services/audit";
import { clientIp } from "@/server/auth/session";
import { getTranslator } from "@/lib/preferences-server";

/** Access-checked download. Files live outside /public and are never served directly (NFR security). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const t = await getTranslator();
  const text = { "Content-Type": "text/plain; charset=utf-8" };
  if (!user) return new NextResponse(t("غير مصرح", "Not authorised"), { status: 401, headers: text });
  const id = Number((await params).id);
  const a = Number.isInteger(id) && id > 0 ? await canDownloadAttachment(user, id) : null;
  if (!a) return new NextResponse(t("غير موجود", "Not found"), { status: 404, headers: text });
  try {
    const buf = await readStoredFile(a.storedName);
    await audit(db, { userId: user.id, action: "FILE_DOWNLOADED", entityType: "Attachment", entityId: a.id, newValue: { complaintId: a.complaintId }, ipAddress: await clientIp() });
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": a.mimeType,
        "Content-Length": String(buf.length),
        "Content-Disposition": `${a.mimeType.startsWith("image/") || a.mimeType === "application/pdf" ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(a.originalName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new NextResponse(t("الملف غير متاح", "The file is no longer available"), { status: 410, headers: text });
  }
}
