"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { saveHandoff } from "@/lib/assistant/handoff";
import { useTranslator } from "@/components/layout/Preferences";
import { analyzeComplaint } from "@/lib/assistant/analyze";
import { AssistantResult } from "./AssistantResult";
import { MultilingualNote } from "@/components/translate/MultilingualNote";
import { TranslatePanel, NO_TRANSLATION, type TranslationState } from "@/components/translate/TranslatePanel";

/** Homepage assistant: the analysis runs in the browser. Nothing is stored or submitted, and no complaint is created. */
export function AssistantDemo() {
  const t = useTranslator();
  const [text, setText] = useState("");
  const router = useRouter();
  const [tr, setTr] = useState<TranslationState>(NO_TRANSLATION);
  // The analysis reads the translation while it is shown, otherwise the text as typed.
  const result = useMemo(() => analyzeComplaint(text, { sourceLang: tr.sourceLang, extra: tr.analysisExtra }), [tr.analysisExtra, tr.sourceLang, text]);
  return (
    <section id="assistant" className="landing-section mx-auto max-w-6xl px-5 py-10" aria-labelledby="assistant-title">
      <p className="eyebrow">{t("حلّل شكواك قبل تقديمها", "Review your complaint before you submit it")}</p>
      <h2 id="assistant-title" className="mt-2 text-2xl font-bold">{t("المساعد الذكي للشكاوى", "Smart Complaint Assistant")}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-ink-600">{t("يقترح القطاع والتصنيف والنواقص ويحذّر من البيانات الحساسة. يعمل التحليل داخل متصفحك. وإن اخترت الترجمة فيُرسل النص مرة واحدة إلى خدمة ترجمة ولا يُحفظ. لا تُنشأ شكوى.", "It suggests the sector, category and gaps, and warns about sensitive data. Analysis runs in your browser; if you choose to translate, the text is sent once to a translation service and is not stored. No complaint is created.")}</p>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <MultilingualNote className="mb-3" />
          <label htmlFor="assistant-text" className="text-sm font-medium text-ink-800">{t("نص الشكوى", "Complaint text")}</label>
          <textarea id="assistant-text" value={text} onChange={(e) => setText(e.target.value)} rows={7} maxLength={1500} dir="auto"
            className="mt-1.5 text-start w-full rounded-md border border-line-strong bg-surface p-3 text-sm leading-7 focus-visible:outline-2" placeholder={t("اكتب شكواك بلغتك…", "Write your complaint in your own language…")} />
          <TranslatePanel mode="demo" text={text} onChange={setTr} />
          {text && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {text.trim().length >= 30 && <button type="button" data-testid="carry-to-form" onClick={() => { saveHandoff(text); router.push("/beneficiary/complaints/new"); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-brand-700 px-3.5 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">{t("تقديم شكوى بهذا النص", "Submit a complaint with this text")}<ArrowLeft className="size-4 ltr:rotate-180" aria-hidden /></button>}
              <button type="button" onClick={() => setText("")} className="min-h-11 px-2 text-xs text-ink-600 underline">{t("مسح", "Clear")}</button>
              {text.trim().length >= 30 && <p className="basis-full text-2xs leading-5 text-ink-600">{t("يُنقل النص عبر هذا التبويب فقط ولا يُرسل إلى الخادم ولا يُحفظ، ويُحذف بمجرد فتح نموذج الشكوى. ستحتاج إلى تسجيل الدخول أولاً ثم تصل إلى النموذج مباشرة، ولن يُستبدل أي مسودة لديك دون موافقتك.", "The text is carried through this tab only. It is not sent to the server or stored, and it is removed as soon as the complaint form opens. You sign in first and then land directly on the form; an existing draft is never replaced without your approval.")}</p>}
            </div>
          )}
        </div>
        <div className="rounded-lg border border-line bg-canvas p-4"><AssistantResult a={result} compact /></div>
      </div>
    </section>
  );
}
