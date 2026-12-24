"use client";
// Legal opinion editor: templates (never overwrite without asking), a searchable training guidance
// library with one-click insert, a saved draft, and the normal response submission.
import { useMemo, useRef, useState, useTransition } from "react";
import { BookOpen, Plus, Save } from "lucide-react";
import { useTranslator } from "@/components/layout/Preferences";
import { useToast } from "@/components/ui/Toast";
import { ActionForm, SubmitButton, TextareaField } from "@/components/ui/Form";
import { FileInput } from "@/components/ui/FileInput";
import { Button } from "@/components/ui/Button";
import { respondInfoRequestAction, saveLegalDraftAction } from "@/server/actions/workflow";
import { LEGAL_GUIDANCE, LEGAL_TEMPLATES } from "@/lib/legal-guidance";
import { cn } from "@/lib/cn";

export function LegalOpinion({ requestId, draft, sector, sectorLabels }: { requestId: number; draft: string | null; sector: string; sectorLabels: Record<string, string> }) {
  const t = useTranslator();
  const toast = useToast();
  const box = useRef<HTMLTextAreaElement>(null);
  const [saving, start] = useTransition();
  const [savedText, setSavedText] = useState(draft ?? "");
  const [q, setQ] = useState("");
  const [onlySector, setOnlySector] = useState(true);

  const library = useMemo(() => {
    const term = q.trim().toLowerCase();
    return LEGAL_GUIDANCE.filter((g) => (!onlySector || g.sector === "ALL" || g.sector === sector))
      .filter((g) => !term || [...g.title, ...g.text].some((s) => s.toLowerCase().includes(term)));
  }, [q, onlySector, sector]);

  const applyTemplate = (text: string, conclusive?: boolean) => {
    const el = box.current;
    if (!el) return;
    // A template that already states a conclusion is never inserted silently: the author confirms it is their own opinion.
    if (conclusive && !window.confirm(t("هذا القالب يتضمن خلاصة جاهزة (قبول أو رفض). استخدمه فقط إذا كان هذا هو رأيك القانوني. هل تريد إدراجه؟", "This template already states a conclusion (accept or reject). Use it only if it is your own legal opinion. Insert it?"))) return;
    if (el.value.trim() && !window.confirm(t("سيُستبدل النص الحالي بالقالب. هل تريد المتابعة؟", "The current text will be replaced by the template. Continue?"))) return;
    el.value = text;
    el.focus();
  };
  const insert = (text: string) => {
    const el = box.current;
    if (!el) return;
    const at = el.selectionStart ?? el.value.length;
    const before = el.value.slice(0, at);
    const glue = before && !before.endsWith("\n") ? "\n" : "";
    el.value = `${before}${glue}${text}\n${el.value.slice(el.selectionEnd ?? at)}`;
    el.focus();
    const pos = before.length + glue.length + text.length + 1;
    el.setSelectionRange(pos, pos);
    toast(t("أُدرج النص في الرأي.", "Inserted into the opinion."), "info");
  };
  const saveDraft = () =>
    start(async () => {
      const text = box.current?.value ?? "";
      const r = await saveLegalDraftAction(requestId, text).catch(() => ({ ok: false }));
      if (r.ok) setSavedText(text);
      toast(r.ok ? t("حُفظت المسودة.", "Draft saved.") : t("تعذّر حفظ المسودة.", "Couldn't save the draft."), r.ok ? "success" : "error");
    });

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs font-medium text-ink-500">{t("قوالب الرأي", "Opinion templates")}</p>
        <div className="flex flex-wrap gap-2">
          {LEGAL_TEMPLATES.map((x) => (
            <Button key={x.key} type="button" variant="secondary" size="sm" onClick={() => applyTemplate(t(...x.text), x.conclusive)}>{t(...x.label)}</Button>
          ))}
        </div>
      </div>

      <ActionForm action={respondInfoRequestAction} className="space-y-4">
        <input type="hidden" name="requestId" value={requestId} />
        <TextareaField ref={box} name="responseText" label={t("الرأي القانوني", "Legal opinion")} required rows={12} defaultValue={draft ?? undefined} hint={t("يصل الرأي إلى الباحث عند الإرسال ولا يمكن تعديله بعدها.", "The opinion goes to the researcher when sent and can't be edited afterwards.")} />
        <FileInput label={t("مستندات داعمة (اختياري)", "Supporting documents (optional)")} />
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={saveDraft} disabled={saving} icon={<Save className="size-4" aria-hidden />}>{saving ? t("جارٍ الحفظ…", "Saving…") : t("حفظ المسودة", "Save draft")}</Button>
          <SubmitButton pendingText={t("جارٍ الإرسال…", "Sending…")}>{t("إرسال الرأي", "Submit opinion")}</SubmitButton>
          {savedText && <span className="text-2xs text-ink-500">{t("توجد مسودة محفوظة.", "A draft is saved.")}</span>}
        </div>
      </ActionForm>

      <section aria-labelledby="guidance-title" className="rounded-md border border-line">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h3 id="guidance-title" className="flex items-center gap-2 text-sm font-semibold text-ink-900"><BookOpen className="size-4" aria-hidden />{t("تعليمات وإرشادات قانونية", "Legal instructions and guidance")}</h3>
          <span className="rounded bg-warning-50 px-2 py-0.5 text-2xs font-semibold text-warning-700">{t("إرشادية لأغراض التدريب", "Guidance for training purposes only")}</span>
        </header>
        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
          <label className="sr-only" htmlFor="guidance-q">{t("ابحث في الإرشادات", "Search the guidance")}</label>
          <input id="guidance-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ابحث في الإرشادات…", "Search the guidance…")} className="h-9 min-w-[200px] flex-1 rounded-md border border-line-strong bg-surface px-3 text-sm" />
          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-700">
            <input type="checkbox" checked={onlySector} onChange={(e) => setOnlySector(e.target.checked)} className="size-4 accent-brand-700" />
            {t(`العامة وقطاع ${sectorLabels[sector] ?? sector} فقط`, `General and ${sectorLabels[sector] ?? sector} only`)}
          </label>
        </div>
        <ul className="max-h-80 divide-y divide-line overflow-y-auto">
          {library.length === 0 && <li className="px-4 py-4 text-sm text-ink-500">{t("لا توجد إرشادات مطابقة.", "No matching guidance.")}</li>}
          {library.map((g) => (
            <li key={g.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-900">{t(...g.title)} <span className={cn("ms-1 text-2xs font-normal text-ink-500")}>{g.sector === "ALL" ? t("عام", "General") : sectorLabels[g.sector] ?? g.sector}</span></p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-700">{t(...g.text)}</p>
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={() => insert(t(...g.text))} icon={<Plus className="size-4" aria-hidden />} aria-label={t(`إدراج: ${g.title[0]}`, `Insert: ${g.title[1]}`)}>{t("إدراج", "Insert")}</Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
