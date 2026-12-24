// Demo environment helpers (fictional accounts; see DEMO_ACCOUNTS.md).
export const DEMO_PASSWORD = "Ensaf@2026";
export const isHosted = () => process.env.ENSAF_HOSTED === "true";
export const isDemo = () => !isHosted() && process.env.DEMO_SHOW_OTP === "true";
/** Fictional demo accounts. `role` groups them for quick sign-in and role switching. */
export const DEMO_ACCOUNTS = [
  { email: "mohammed@example.test", role: "BENEFICIARY", label: "مستفيد (مواطن)", labelEn: "Beneficiary (citizen)", desc: "يقدّم شكوى ويتابع مراحلها ويرد على طلبات المعلومات.", descEn: "Submits a complaint, follows its stages and answers information requests." },
  { email: "amina@example.test", role: "BENEFICIARY", label: "مستفيدة (مقيمة)", labelEn: "Beneficiary (resident)", desc: "مستفيدة ثانية بشكاوى مختلفة.", descEn: "A second beneficiary with different complaints." },
  { email: "yuki.tanaka@example.test", role: "BENEFICIARY", label: "مستفيد زائر (اليابان)", labelEn: "Beneficiary, visitor from Japan", desc: "زائر ياباني بجواز سفر. يكتب شكواه باليابانية ويراجع ترجمتها، وتُفتح الواجهة بالإنجليزية.", descEn: "A Japanese visitor with a passport. Writes the complaint in Japanese and reviews its translation; the interface opens in English.", defaultLocale: "en" as const },
  { email: "fahad.q@ensaf.test", role: "RESEARCHER", label: "باحث — الاتصالات والتقنية", labelEn: "Researcher, telecom and technology", desc: "يدرس الشكوى ويطلب الإفادات ويرفع التوصية إلى اللجنة.", descEn: "Studies the case, requests responses and sends a recommendation to the committee." },
  { email: "reem.s@ensaf.test", role: "RESEARCHER", label: "باحثة — الخدمات العامة", labelEn: "Researcher, public services", desc: "باحثة ثانية لقطاعات الخدمات العامة.", descEn: "A second researcher for public-service sectors." },
  { email: "committee.chair@ensaf.test", role: "COMMITTEE_MEMBER", label: "رئيس اللجنة", labelEn: "Committee chair", desc: "يصوّت على التوصيات ويصدر القرار المسبّب.", descEn: "Votes on recommendations and issues the reasoned decision." },
  { email: "lamia.g@ensaf.test", role: "COMMITTEE_MEMBER", label: "عضو اللجنة — قانونية", labelEn: "Committee member, legal", desc: "تُقرّ بعدم تعارض المصالح ثم تصوّت. جرّب التنحي أو التصويت.", descEn: "Declares no conflict, then votes. Try recusing or voting." },
  { email: "turki.a@ensaf.test", role: "COMMITTEE_MEMBER", label: "عضو اللجنة — فني", labelEn: "Committee member, technical", desc: "عضو ثالث لتجربة الأغلبية والتعادل.", descEn: "A third member, to try majority and tie outcomes." },
  { email: "noura.q@ensaf.test", role: "COMMITTEE_MEMBER", label: "عضو اللجنة — مالية", labelEn: "Committee member, finance", desc: "عضو رابع: تنحّي عضو واحد لا يوقف القرار.", descEn: "A fourth member: one recusal does not block a decision." },
  { email: "legal@ensaf.test", role: "DEPARTMENT_REP", label: "الإدارة القانونية", labelEn: "Legal department", desc: "يقدّم الرأي القانوني عند طلبه.", descEn: "Gives a legal opinion when one is requested." },
  { email: "rep@sahab-telecom.test", role: "PROVIDER_REP", label: "ممثل مقدم خدمة", labelEn: "Service provider representative", desc: "يرد على طلبات الإفادة وينفّذ القرارات.", descEn: "Answers response requests and implements decisions." },
  { email: "admin@ensaf.test", role: "ADMIN", label: "مدير الشكاوى", labelEn: "Complaints manager", desc: "يفرز الشكاوى ويسندها ويتابع المؤشرات والتقارير.", descEn: "Screens and assigns complaints, and follows metrics and reports." },
];
export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];
export const isDemoAccount = (email: string) => DEMO_ACCOUNTS.some((a) => a.email === email);

/**
 * Shared demo accounts are used by every visitor at once, so their identity and credentials are
 * read-only, and a demo manager cannot grant privileges or switch off accounts and reference data.
 * Enforced in the server actions; hiding buttons is not relied upon.
 */
export const isSharedDemoAccount = isDemoAccount;
