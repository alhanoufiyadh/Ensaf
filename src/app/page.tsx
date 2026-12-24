import { getTranslator } from "@/lib/preferences-server";
import { PreferenceControls } from "@/components/layout/Preferences";
import Link from "next/link";
import { ArrowLeft, ClipboardList, FileText, MessageSquareWarning, PlayCircle, UserCheck } from "lucide-react";
import { LandingFaq, LandingNavigation } from "@/components/landing/LandingInteractions";
import { SectorOrbit } from "@/components/landing/SectorOrbit";
import { Logo } from "@/components/layout/Logo";
import { LinkButton } from "@/components/ui/Button";
import { getCurrentUser } from "@/server/auth/session";
import { BrandIntro } from "@/components/landing/BrandIntro";
import { LanguageStory } from "@/components/landing/LanguageStory";
import { InteractiveJourney } from "@/components/landing/InteractiveJourney";
import { AssistantDemo } from "@/components/assistant/AssistantDemo";
import { ROLE_HOME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function Landing() {
  const translate = await getTranslator();
  const FAQ = [
    { q: translate("من يمكنه تقديم شكوى؟", "Who can submit a complaint?"), a: translate("المواطنون والمقيمون والزوار، بعد إنشاء حساب برقم الهوية الوطنية أو الإقامة أو جواز السفر.", "Citizens, residents, and visitors can create an account with a national ID, residence permit, or passport.") },
    { q: translate("هل أحتاج إلى التواصل مع مقدم الخدمة أولاً؟", "Should I contact the service provider first?"), a: translate("نعم، يُشترط تقديم بلاغ لدى مقدم الخدمة أولاً. أدخل رقم ذلك البلاغ في نموذج الشكوى لتسريع الدراسة.", "Yes. File a report with the provider first and enter its reference in the complaint form to speed up the review.") },
    { q: translate("كيف أعرف ما يحدث لشكواي؟", "How do I track my complaint?"), a: translate("تعرض صفحة الشكوى مراحلها والخطوة الحالية وتاريخ كل تحديث، ويصلك إشعار عند كل تغيير مهم وعند صدور القرار.", "The complaint page shows the current stage and update history. You receive notifications for important changes and when a decision is issued.") },
    { q: translate("هل يطّلع مقدم الخدمة على بياناتي الشخصية؟", "Can the provider see my personal information?"), a: translate("لا يطّلع مقدم الخدمة إلا على اسمك وتفاصيل الشكوى اللازمة للرد، ولا تُعرض له بيانات الهوية أو التواصل.", "The provider can see your name and the complaint details needed to respond. Identity and contact details are kept private.") },
    { q: translate("ماذا لو لم ينفّذ مقدم الخدمة القرار؟", "What if the provider does not implement the decision?"), a: translate("يُحدَّد لمقدم الخدمة موعد للتنفيذ، ولا تُغلق الشكوى إلا بعد تحقق الباحث من الأدلة المقدمة. يظهر التأخير للمسؤولين مباشرة.", "The provider receives a deadline. The specialist verifies evidence before closing the complaint, and staff can see overdue cases.") },
  ];

  const user = await getCurrentUser();
  // Hero actions follow the signed-in role: only beneficiaries (and guests) submit; staff get their own work queues.
  const role = user?.role;
  const hero = !user
    ? { a: ["/register", translate("تقديم شكوى", "Submit a complaint")], b: ["/login", translate("متابعة شكوى", "Track a complaint")] }
    : role === "BENEFICIARY"
      ? { a: ["/beneficiary/complaints/new", translate("تقديم شكوى", "Submit a complaint")], b: ["/beneficiary/complaints", translate("متابعة شكاواي", "Track my complaints")] }
      : role === "ADMIN" ? { a: ["/admin/complaints", translate("مراجعة الشكاوى الواردة", "Review incoming complaints")], b: ["/admin/early-warning", translate("مركز الإنذار المبكر", "Early warning center")] }
      : role === "RESEARCHER" ? { a: ["/researcher", translate("صندوق عملي", "My work inbox")], b: ["/researcher/complaints", translate("الشكاوى المسندة", "Assigned complaints")] }
      : role === "COMMITTEE_MEMBER" ? { a: ["/committee", translate("قائمة اللجنة", "Committee queue")], b: ["/committee/decisions", translate("القرارات", "Decisions")] }
      : role === "DEPARTMENT_REP" ? { a: ["/department/requests", translate("طلبات الإفادة", "Response requests")], b: ["/department", translate("مساحة عملي", "My workspace")] }
      : { a: ["/provider/requests", translate("طلبات الإفادة", "Response requests")], b: ["/provider/decisions", translate("القرارات الواجب تنفيذها", "Decisions to implement")] };
  return (
    <div className="bg-surface">
      {!user && <BrandIntro name={translate("إنصاف", "Ensaf")} subtitle={translate("منصة إدارة شكاوى المستفيدين", "Complaints Management Platform")} />}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-5">
          <Link href="/" aria-label={translate("إنصاف — الرئيسية", "Ensaf — Home")} className="shrink-0 rounded-md"><Logo /></Link>
          <div className="hidden flex-1 justify-center lg:flex"><LandingNavigation label={translate("أقسام الصفحة", "Page sections")} sections={[
            { id: "how", label: translate("كيف تعمل المنصة", "How it works") },
            { id: "assistant", label: translate("المساعد", "Assistant") },
            { id: "sectors", label: translate("القطاعات", "Sectors") },
            { id: "faq", label: translate("الأسئلة الشائعة", "FAQ") },
          ]} /></div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 sm:border-e sm:border-line sm:pe-3"><PreferenceControls /></div>
            {user ? (
              <LinkButton href={ROLE_HOME[user.role]} size="sm">{translate("مساحة عملي", "My workspace")}</LinkButton>
            ) : (
              <>
                <LinkButton href="/login" variant="ghost" size="sm">{translate("تسجيل الدخول", "Sign in")}</LinkButton>
                {/* Intentional: on phones the header keeps only "Sign in"; account creation stays one tap away
                    through the hero's primary button (which leads to /register for guests) and the sign-in page tabs. */}
                <span className="hidden sm:inline-flex"><LinkButton href="/register" size="sm">{translate("إنشاء حساب", "Create an account")}</LinkButton></span>
              </>
            )}
          </div>
        </div>
        {/* Below lg the section links get their own row; from lg they sit inline in the header. */}
        <div className="lg:hidden"><LandingNavigation label={translate("أقسام الصفحة", "Page sections")} sections={[
            { id: "how", label: translate("كيف تعمل المنصة", "How it works") },
            { id: "assistant", label: translate("المساعد", "Assistant") },
          { id: "sectors", label: translate("القطاعات", "Sectors") },
          { id: "faq", label: translate("الأسئلة الشائعة", "FAQ") },
        ]} /></div>
      </header>

      <main id="main">
        <section className="border-b border-line bg-canvas">
          <div className="mx-auto max-w-4xl px-5 py-11 text-center sm:py-16">
            <p className="text-sm font-semibold text-brand-700">{translate("للمواطنين والمقيمين والزوار", "For citizens, residents, and visitors")}</p>
            <h1 className="mx-auto mt-4 max-w-3xl text-[2rem] font-bold leading-[1.35] tracking-tight text-ink-900 sm:text-[3.25rem]">{translate("قدّم شكواك وتابعها حتى الإغلاق", "Submit your complaint and track it through resolution")}</h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-ink-600 sm:text-lg">{translate("من تقديم الشكوى إلى صدور القرار وتنفيذه، تابع كل خطوة بوضوح وشفافية.", "Follow every step of your complaint, from submission through the decision and its implementation.")}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <LinkButton href={hero.a[0]} size="lg" icon={<ArrowLeft className="order-last size-4 ltr:rotate-180" aria-hidden />}>{hero.a[1]}</LinkButton>
              <LinkButton href={hero.b[0]} size="lg" variant="secondary">{hero.b[1]}</LinkButton>
            </div>
            <p className="mt-5"><Link href="/user-guide" className="link inline-flex items-center gap-1.5 text-sm font-semibold"><PlayCircle className="size-4" aria-hidden />{translate("دليل استخدام المنصة", "User Guide")}</Link></p>
          </div>
        </section>

        <LanguageStory
          eyebrow={translate("٢٢ لغة تقرأها المنصة", "22 languages the platform reads")}
          title={translate("لغتك ليست عائقًا.", "Your language is no barrier.")}
          sub={translate("اكتب شكواك بلغتك، وتُرجمها إلى العربية أو الإنجليزية إن أردت.", "Write in your own language. Translate your complaint into Arabic or English if you wish.")}
          subOther={translate("Write in your own language and translate your complaint into Arabic or English.", "اكتب شكواك بلغتك وترجمها إلى العربية أو الإنجليزية.") /* i18n-ignore: the other language is shown on purpose */}
          cta={translate("جرّب المساعد", "Try the assistant")} />

        <section id="how" className="landing-section mx-auto max-w-6xl px-5 py-10">
          <p className="eyebrow">{translate("رحلة الشكوى", "The complaint journey")}</p>
          <h2 className="mt-2 text-2xl font-bold">{translate("كيف تُعالج شكواك؟", "How your complaint is handled")}</h2>
          <InteractiveJourney />
        </section>

        <section id="requirements" className="landing-section border-y border-line bg-canvas" aria-labelledby="req-title">
          <div className="mx-auto max-w-6xl px-5 py-10">
            <h2 id="req-title" className="text-2xl font-bold">{translate("ماذا تحتاج قبل التقديم؟", "What you need before submitting")}</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [UserCheck, translate("حساب موثّق", "A verified account"), translate("للمواطن أو المقيم أو الزائر، برقم الهوية أو الإقامة أو الجواز وجوال للتحقق.", "For citizens, residents and visitors: an ID, residency or passport number and a mobile number for verification.")],
                [MessageSquareWarning, translate("محاولة الحل مع مقدم الخدمة أولاً", "Try the provider first"), translate("جهّز رقم البلاغ لدى مقدم الخدمة إن توفر.", "Have the provider ticket number ready if you have one.")],
                [FileText, translate("وصف واضح", "A clear description"), translate("ماذا حدث ومتى وما أثره عليك والمبلغ إن وُجد.", "What happened, when, how it affected you, and any amount.")],
                [ClipboardList, translate("مستندات داعمة (اختيارية)", "Supporting documents (optional)"), translate("PDF أو صورة أو DOCX، حتى 5 ملفات.", "PDF, image or DOCX, up to 5 files.")],
              ].map(([Icon, title, text], i) => {
                const I = Icon as typeof UserCheck;
                return <li key={i} className="rounded-lg border border-line bg-surface p-4"><I className="size-5 text-brand-700" aria-hidden /><h3 className="mt-2 font-semibold text-ink-900">{title as string}</h3><p className="mt-1 text-sm leading-7 text-ink-600">{text as string}</p></li>;
              })}
            </ul>
          </div>
        </section>

        <AssistantDemo />

        <SectorOrbit />

        <section id="faq" className="landing-section border-t border-line bg-canvas">
          <div className="mx-auto max-w-3xl px-5 py-12">
            <h2 className="text-2xl font-bold">{translate("الأسئلة الشائعة", "Frequently asked questions")}</h2>
            <LandingFaq questions={FAQ} />
          </div>
        </section>
      </main>

      <footer className="bg-brand-950 text-brand-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-xs">
          <Logo inverted />
          <Link href="/user-guide" className="font-semibold underline-offset-4 hover:underline">{translate("دليل استخدام المنصة", "User Guide")}</Link>
          <p className="leading-relaxed text-brand-200/80">{translate("إنصاف مشروع تدريبي لجهة افتراضية، ولا يمثل أي جهة حكومية. أسماء الجهات ومقدمي الخدمات وجميع البيانات وهمية.", "Ensaf is a training project for a fictional organization. All provider names, organizations, and data are fictional.")}</p>
        </div>
      </footer>
    </div>
  );
}
