import { expect, it } from "vitest";
import { FILE_RULES } from "@/lib/constants";
import { validateFiles } from "@/server/services/files";

it("accepts a recognized PDF header and rejects false file types, excess size, and too many files", async () => {
  const pdf = new File(["%PDF-1.7"], "invoice.pdf", { type: "application/pdf" });
  expect((await validateFiles([pdf])).files).toHaveLength(1);
  const invalidFiles = [
    [new File(["plain text"], "invoice.pdf", { type: "application/pdf" })],
    [new File(["%PDF-1.7"], "invoice.html", { type: "text/html" })],
    [new File([new Uint8Array(FILE_RULES.maxBytes + 1)], "invoice.pdf")],
    Array.from({ length: FILE_RULES.maxFiles + 1 }, () => pdf),
  ];
  for (const files of invalidFiles) {
    const result = await validateFiles(files);
    expect(result.error).toBeTruthy();
    expect(result.files).toHaveLength(0);
  }
});
