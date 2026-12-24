import "server-only";
import { bi } from "@/lib/i18n/messages";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { FILE_RULES } from "@/lib/constants";

const ROOT = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "storage/uploads");

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Checks the file's leading bytes so a renamed file cannot pass as a PDF/image. */
function magicMatches(ext: string, buf: Buffer): boolean {
  const h = buf.subarray(0, 8);
  if (ext === "pdf") return h.subarray(0, 4).toString("latin1") === "%PDF";
  if (ext === "png") return h[0] === 0x89 && h.subarray(1, 4).toString("latin1") === "PNG";
  if (ext === "jpg" || ext === "jpeg") return h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff;
  if (ext === "docx") return h[0] === 0x50 && h[1] === 0x4b; // ZIP container
  return false;
}

export type ValidFile = { originalName: string; ext: string; mimeType: string; buffer: Buffer; size: number };

/** Validates uploaded files. Returns an Arabic error message or the files. */
export async function validateFiles(entries: FormDataEntryValue[]): Promise<{ error?: string; files: ValidFile[] }> {
  const files = entries.filter((f): f is File => typeof f === "object" && "arrayBuffer" in f && f.size > 0);
  if (files.length > FILE_RULES.maxFiles) return { error: bi(`الحد الأقصى ${FILE_RULES.maxFiles} ملفات في المرة الواحدة.`, `You can upload up to ${FILE_RULES.maxFiles} files at a time.`), files: [] };
  const out: ValidFile[] = [];
  for (const f of files) {
    const name = f.name.normalize("NFC").replace(/[\\/]/g, "_").slice(0, 150);
    const ext = name.split(".").pop()?.toLowerCase() ?? "";
    if (!FILE_RULES.extensions.includes(ext)) return { error: bi(`نوع الملف «${name}» غير مسموح. الأنواع المسموحة: ${FILE_RULES.label}.`, `The file type of “${name}” is not allowed. Allowed: PDF, JPG, PNG or DOCX, up to 5 MB each.`), files: [] };
    if (f.size > FILE_RULES.maxBytes) return { error: bi(`حجم الملف «${name}» يتجاوز 5 ميجابايت.`, `“${name}” is larger than 5 MB.`), files: [] };
    const buffer = Buffer.from(await f.arrayBuffer());
    if (!magicMatches(ext, buffer)) return { error: bi(`محتوى الملف «${name}» لا يطابق امتداده.`, `The content of “${name}” does not match its file type.`), files: [] };
    out.push({ originalName: name, ext, mimeType: MIME[ext], buffer, size: f.size });
  }
  return { files: out };
}

/** Writes a validated file to private storage with a random name. */
export async function storeFile(f: ValidFile): Promise<string> {
  await mkdir(ROOT, { recursive: true });
  const storedName = `${randomUUID()}.${f.ext}`;
  await writeFile(path.join(ROOT, storedName), f.buffer);
  return storedName;
}

export async function readStoredFile(storedName: string): Promise<Buffer> {
  if (!/^[0-9a-f-]{36}\.[a-z]{3,4}$/.test(storedName)) throw new Error("invalid name");
  return readFile(path.join(ROOT, storedName));
}
