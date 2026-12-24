import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { PreferenceControls } from "@/components/layout/Preferences";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الخصوصية ومعالجة النصوص", "Privacy and text processing") };
}

/** Where the platform says plainly which text stays in the browser and which text can leave it. */
export default async function PrivacyPage() {
  const { locale } = await getPreferences();
  const t = translator(locale);
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3"><Link href="/" aria-label={t("إنصاف — الرئيسية", "Ensaf — Home")}><Logo subtitle={false} /></Link><PreferenceControls /></div>
      </header>
      <main id="main" className="mx-auto max-w-3xl space-y-6 px-4 py-8 text-sm leading-7 text-ink-800">
        <h1 className="text-xl font-bold text-ink-900">{t("الخصوصية ومعالجة النصوص", "Privacy and text processing")}</h1>
        <section aria-labelledby="local">
          <h2 id="local" className="text-base font-semibold text-ink-900">{t("التحليل المحلي (داخل متصفحك)", "Local analysis (inside your browser)")}</h2>
          <p className="mt-1">{t("مساعد إنصاف يحلل نص الشكوى بقواعد ثابتة ومطابقة كلمات، ويعمل كله في متصفحك. ليس نموذجاً لغوياً، ولا يرسل النص إلى أي جهة، ولا يحفظ نص العرض التجريبي في الصفحة الرئيسية.", "The Ensaf assistant analyses complaint text with fixed rules and keyword matching, entirely in your browser. It is not a language model, it sends the text nowhere, and the homepage demonstration text is not stored.")}</p>
        </section>
        <section aria-labelledby="translate">
          <h2 id="translate" className="text-base font-semibold text-ink-900">{t("الترجمة الاختيارية (خدمة خارجية)", "Optional translation (external service)")}</h2>
          <ul className="mt-1 list-disc space-y-1 ps-5">
            <li>{t("لا يُرسل شيء إلا عندما تضغط «ترجمة». عندها يُرسل نص الشكوى، وعنوانها إن كنت تملك حساباً وتقدّم شكوى، إلى خدمة Cloudflare Workers AI.", "Nothing is sent unless you press Translate. Then the complaint text, and its title when you are submitting a complaint from your account, is sent to Cloudflare Workers AI.")}</li>
            <li>{t("النماذج المستخدمة: Qwen3.8-27B، ونموذج احتياطي هو Mistral Small 3.1. هي نماذج مفتوحة تعمل داخل Cloudflare.", "Models: Qwen3.8-27B, with Mistral Small 3.1 as a backup. Both are open models run inside Cloudflare.")}</li>
            <li>{t("بحسب وثائق Cloudflare، لا تحتفظ Workers AI بالمدخلات والمخرجات بعد انتهاء الطلب ولا تستخدمها لتدريب النماذج، وقد تحتفظ ببيانات تشغيلية (أوقات وأحجام وعدد الطلبات) لا تتضمن النص. لا يوضح ذلك مكان المعالجة الجغرافي.", "According to Cloudflare's documentation, Workers AI does not retain inputs and outputs after the request and does not train models on them. It may keep operational metadata (times, sizes, counts) that does not include the text. The documentation does not state where processing takes place.")}</li>
            <li>{t("قبل الإرسال تُستبدل أرقام الهوية والجوال والبريد الإلكتروني والبطاقات والآيبان بعلامات ثم تعود بعد الترجمة. هذا الإخفاء آلي وقد لا يلتقط كل شيء، فلا يعني أن بياناتك الشخصية أُزيلت كلها. تجنّب كتابة ما لا يلزم.", "Before sending, ID, phone, email, card and IBAN numbers are replaced with markers and restored afterwards. This masking is automatic and may miss things, so it does not mean all personal data is removed. Avoid writing what is not needed.")}</li>
            <li>{t("الترجمة آلية وقد تخطئ. لا تُعتمد إلا بعد مراجعتك وموافقتك، ويُحفظ نصك الأصلي معها ليراه الباحثون المخوّلون.", "The translation is automatic and can be wrong. It is used only after you review and approve it, and your original text is kept with it for authorised researchers.")}</li>
            <li>{t("لعرض نتيجة التحليل بلغات ليس لها نص جاهز في المنصة، تُرسل مرة واحدة تسميات الواجهة الثابتة (أسماء القطاعات والنواقص والخطوات) فقط، دون أي جزء من شكواك، وتُحفظ الترجمة على الخادم لتُستعمل مجدداً. التصنيف ودرجة الاكتمال لا يتغيران بتغيّر لغة العرض.", "To show the analysis in languages that have no ready-made text in the platform, only the fixed interface labels (sector names, missing items, next steps) are sent, once, with no part of your complaint. The result is kept on the server and reused. The classification and the completeness score do not change with the display language.")}</li>
            <li>{t("الترجمة اختيارية دائماً: يمكنك تقديم الشكوى بلغتها الأصلية.", "Translation is always optional: you can submit the complaint in its original language.")}</li>
          </ul>
        </section>
        <p><Link href="/" className="link">{t("العودة إلى الرئيسية", "Back to the homepage")}</Link></p>
      </main>
    </>
  );
}
