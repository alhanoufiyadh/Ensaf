import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { hasJudgePass } from "@/server/auth/judge";

// The judges-only demonstration videos. Not in /public: served only to a browser holding a valid judges pass,
// from a private folder (JUDGE_MEDIA_DIR). Range requests are supported so the video can be seeked.
const FILES: Record<string, string> = {
  "ensaf-judges-demo-ar.mp4": "video/mp4",
  "ensaf-judges-demo-en.mp4": "video/mp4",
  "subtitles-ar.vtt": "text/vtt; charset=utf-8",
  "subtitles-en.vtt": "text/vtt; charset=utf-8",
};
const ROOT = path.resolve(process.env.JUDGE_MEDIA_DIR ?? "storage/judges-media");
const HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes" };

export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const type = FILES[file];
  if (!type) return new NextResponse("Not found", { status: 404 });
  if (!(await hasJudgePass())) return new NextResponse("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  let size: number;
  try { size = statSync(path.join(ROOT, file)).size; } catch { return new NextResponse("Not found", { status: 404 }); }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  let start = 0, end = size - 1, status = 200;
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); }
    else { start = Math.max(0, size - Number(m[2])); }
    if (start > end || start >= size) return new NextResponse(null, { status: 416, headers: { ...HEADERS, "Content-Range": `bytes */${size}` } });
    status = 206;
  }
  const stream = Readable.toWeb(createReadStream(path.join(ROOT, file), { start, end })) as ReadableStream;
  return new NextResponse(stream, { status, headers: { ...HEADERS, "Content-Type": type, "Content-Length": String(end - start + 1), ...(status === 206 ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}) } });
}
