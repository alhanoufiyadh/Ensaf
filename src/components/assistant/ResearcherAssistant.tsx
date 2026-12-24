"use client";

import { useState } from "react";
import { CheckCircle2, Circle, ClipboardCopy, Send } from "lucide-react";
import { useTranslator, useLocale } from "@/components/layout/Preferences";
import { Button } from "@/components/ui/Button";
import type { ResearcherAssist } from "@/lib/assistant/researcher";

/** Researcher support card. Drafts are editable text; "Use in request" only fills the form, it sends nothing. */
export function ResearcherAssistant({ data }: { data: ResearcherAssist }) {
  const t = useTranslator();
  const locale = useLocale();
  const [request, setRequest] = useState(locale === "ar" ? data.requestDraft.ar : data.requestDraft.en);
  const [rec, setRec] = useState(locale === "ar" ? data.recommendationDraft.ar : data.recommendationDraft.en);
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => { try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 1800); } catch { setCopied("err"); } };
  return (
    <div className="space-y-5 text-sm">
      <div>
        <h3 className="font-semibold text-ink-900">{t("ملخص الوقائع والردود", "Facts and responses so far")}</h3>
        <ul className="mt-2 list-disc space-y-1 ps-5 leading-7 text-ink-700">{data.facts.map((f, i) => <li key={i}><bdi>{t(...f)}</bdi></li>)}</ul>
      </div>
      <div>
        <h3 className="font-semibold text-ink-900">{t("خطوات دراسة مقترحة", "Suggested investigation steps")}</h3>
        <ul className="mt-2 space-y-2">{data.steps.map((s, i) => <li key={i} className="flex gap-2">{s.done ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-brand-700" aria-label={t("منجزة", "Done")} /> : <Circle className="mt-1 size-4 shrink-0 text-ink-400" aria-hidden />}<span>{t(s.ar, s.en)}<span className="block text-xs text-ink-500">{t("السبب:", "Why:")} {t(...s.why)}</span></span></li>)}</ul>
      </div>
      <Draft id="req" label={t("مسودة طلب إفادة (قابلة للتعديل)", "Information request draft (editable)")} value={request} onChange={setRequest} copied={copied === "req"} onCopy={() => copy("req", request)}
        extra={<Button type="button" size="sm" variant="subtle" icon={<Send className="size-4" aria-hidden />} onClick={() => { window.dispatchEvent(new CustomEvent("ensaf:use-request-draft", { detail: request })); document.getElementById("requests")?.scrollIntoView({ block: "start" }); }}>{t("استخدام في طلب جديد", "Use in a new request")}</Button>} />
      <Draft id="rec" label={t("هيكل مقترح للتوصية (قابل للتعديل)", "Suggested recommendation structure (editable)")} value={rec} onChange={setRec} copied={copied === "rec"} onCopy={() => copy("rec", rec)} />
      <p className="rounded-md bg-subtle p-3 text-xs leading-6 text-ink-600">{t(...data.caution)}</p>
    </div>
  );
}
function Draft({ id, label, value, onChange, onCopy, copied, extra }: { id: string; label: string; value: string; onChange: (v: string) => void; onCopy: () => void; copied: boolean; extra?: React.ReactNode }) {
  const t = useTranslator();
  return <div><label htmlFor={`draft-${id}`} className="font-semibold text-ink-900">{label}</label>
    <textarea id={`draft-${id}`} value={value} onChange={(e) => onChange(e.target.value)} rows={8} className="mt-1.5 w-full rounded-md border border-line-strong bg-surface p-3 leading-7" />
    <div className="mt-1.5 flex flex-wrap items-center gap-2"><Button type="button" size="sm" variant="secondary" icon={<ClipboardCopy className="size-4" aria-hidden />} onClick={onCopy}>{copied ? t("تم النسخ", "Copied") : t("نسخ", "Copy")}</Button>{extra}</div></div>;
}
