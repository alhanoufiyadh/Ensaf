"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { labels } from "@/lib/i18n/labels";
import { useId, useRef, useState } from "react";
import { FileText, Paperclip, UploadCloud, X } from "lucide-react";
import { FILE_RULES } from "@/lib/constants";
import { fmtBytes } from "@/lib/format";
import { useFormState } from "./Form";

/** Multi-file picker with client-side pre-checks (server re-validates everything). */
export function FileInput({ name = "files", label, hint, onFilesChange }: { name?: string; label?: string; hint?: string; onFilesChange?: (f: File[]) => void }) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [localError, setLocalError] = useState<string>();
  const t = useTranslator();
  const locale = useLocale();
  label ??= t("المرفقات", "Attachments");
  hint ??= labels(locale).fileRules();
  const state = useFormState();
  const error = localError ?? state.fieldErrors?.[name];

  const sync = (list: File[]) => {
    const dt = new DataTransfer();
    list.forEach((f) => dt.items.add(f));
    if (ref.current) ref.current.files = dt.files;
    setFiles(list);
    onFilesChange?.(list);
  };
  const add = (incoming: FileList | null) => {
    if (!incoming) return;
    const next = [...files];
    for (const f of Array.from(incoming)) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!FILE_RULES.extensions.includes(ext)) return setLocalError(t(`نوع الملف «${f.name}» غير مسموح.`, `The file type of “${f.name}” is not allowed.`));
      if (f.size > FILE_RULES.maxBytes) return setLocalError(t(`حجم الملف «${f.name}» يتجاوز 5 ميجابايت.`, `“${f.name}” is larger than 5 MB.`));
      if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    }
    if (next.length > FILE_RULES.maxFiles) return setLocalError(t(`الحد الأقصى ${FILE_RULES.maxFiles} ملفات.`, `You can attach up to ${FILE_RULES.maxFiles} files.`));
    setLocalError(undefined);
    sync(next);
  };

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-ink-800">{label}</span>
      <label
        htmlFor={id}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
        className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-line-strong bg-subtle px-4 py-6 text-center transition-colors hover:border-brand-400 hover:bg-brand-50/40"
      >
        <UploadCloud className="size-6 text-brand-700" strokeWidth={1.6} aria-hidden />
        <span className="text-sm text-ink-800">
          <span className="font-semibold text-brand-700">{t("اختر الملفات", "Choose files")}</span> {t("أو اسحبها إلى هنا", "or drag them here")}
        </span>
        <span id={`${id}-hint`} className="text-xs text-ink-500">{hint}</span>
      </label>
      <input
        ref={ref}
        id={id}
        name={name}
        type="file"
        multiple
        accept=".pdf,.jpg,.jpeg,.png,.docx"
        className="sr-only"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : `${id}-hint`}
        onChange={(e) => {
          const picked = e.target.files;
          // keep previously chosen files: rebuild the list from state + new picks
          const prev = files;
          const dt = new DataTransfer();
          prev.forEach((f) => dt.items.add(f));
          if (ref.current) ref.current.files = dt.files;
          add(picked);
        }}
      />
      {files.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-md border border-line">
          {files.map((f, i) => (
            <li key={f.name + i} className="flex items-center gap-3 px-3 py-2 text-sm">
              <FileText className="size-4 shrink-0 text-ink-500" />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="num text-xs text-ink-500">{fmtBytes(f.size, locale)}</span>
              <button type="button" aria-label={t(`إزالة ${f.name}`, `Remove ${f.name}`)} onClick={() => sync(files.filter((_, j) => j !== i))} className="rounded p-1 text-ink-400 hover:bg-ink-900/5 hover:text-danger-600">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p id={`${id}-err`} className="mt-1.5 text-xs font-medium text-danger-600">{error}</p>}
      {!files.length && !error && (
        <p className="mt-1.5 flex items-center gap-1 text-xs text-ink-500">
          <Paperclip className="size-3" aria-hidden /> {t("لم تُرفق ملفات بعد", "No files attached yet")}
        </p>
      )}
    </div>
  );
}
