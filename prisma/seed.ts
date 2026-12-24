/*
 * Ensaf demo data — ALL FICTIONAL.
 * Plays 36 complaints through the lifecycle on realistic, chronologically
 * consistent timelines, producing history, requests, findings, decisions,
 * implementation evidence, notifications, simulated messages and audit records.
 * Run: npm run db:reset   (or: npx tsx prisma/seed.ts)
 */
import { COMPLAINT_EN, JOB_EN, NAME_EN } from "./seed-english";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { makePdf, makePng } from "./seed-files";
import { bi } from "../src/lib/i18n/messages";
import { OUTCOME_EN } from "../src/lib/i18n/labels";

const db = new PrismaClient();
const DAY = 86_400_000;
const NOW = new Date();
const UPLOADS = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "storage/uploads");
const PASSWORD = "Ensaf@2026";

// ───────────── reference data ─────────────
const PROVIDERS = {
  sahab: { nameAr: "شركة سحاب للاتصالات", nameEn: "Sahab Telecom", sector: "TELECOM", licenseNo: "TL-1021", contactEmail: "regulatory@sahab-telecom.test" },
  madar: { nameAr: "شركة مدار للاتصالات المتنقلة", nameEn: "Madar Mobile", sector: "TELECOM", licenseNo: "TL-1044", contactEmail: "care@madar-mobile.test" },
  noor: { nameAr: "شركة نور للطاقة", nameEn: "Noor Energy", sector: "ENERGY", licenseNo: "EN-2003", contactEmail: "complaints@noor-energy.test" },
  waha: { nameAr: "شركة مياه الواحة", nameEn: "Al-Waha Water", sector: "WATER", licenseNo: "WT-3110", contactEmail: "service@alwaha-water.test" },
  naqil: { nameAr: "شركة ناقل للطيران", nameEn: "Naqil Air", sector: "TRANSPORT", licenseNo: "TR-4207", contactEmail: "guest@naqil-air.test" },
  bawaba: { nameAr: "متجر بوابة الإلكتروني", nameEn: "Bawaba Online Store", sector: "ECOMMERCE", licenseNo: "EC-5532", contactEmail: "support@bawaba-store.test" },
  rowad: { nameAr: "مصرف الرواد", nameEn: "Al-Rowad Bank", sector: "BANKING", licenseNo: "BK-6008", contactEmail: "customer@alrowad-bank.test" },
} as const;
type PKey = keyof typeof PROVIDERS;

const CATEGORIES = {
  billing: { nameAr: "الفوترة والرسوم", nameEn: "Billing and charges", descriptionEn: "Charges that are not due, or billing errors", description: "مبالغ أو رسوم غير مستحقة أو أخطاء في الفواتير" },
  quality: { nameAr: "جودة الخدمة", nameEn: "Service quality", descriptionEn: "Service below the agreed level or approved standards", description: "مستوى خدمة أقل من المتفق عليه أو المعايير المعتمدة" },
  outage: { nameAr: "انقطاع الخدمة", nameEn: "Service outage", descriptionEn: "Full or partial interruption of the service", description: "توقف الخدمة كلياً أو جزئياً" },
  contract: { nameAr: "شروط العقد والاشتراك", nameEn: "Contract and subscription terms", descriptionEn: "Renewal, cancellation, changed terms and refunds", description: "التجديد والإلغاء وتغيير الشروط والاسترداد" },
  service: { nameAr: "تعامل خدمة العملاء", nameEn: "Customer service handling", descriptionEn: "No response to reports, or poor handling", description: "عدم الاستجابة للبلاغات أو سوء المعالجة" },
  delay: { nameAr: "التأخر في التسليم أو التنفيذ", nameEn: "Delay in delivery or fulfilment", descriptionEn: "Announced service timelines were exceeded", description: "تجاوز المدد المعلنة لتقديم الخدمة" },
} as const;
type CKey = keyof typeof CATEGORIES;

const DEPARTMENTS = {
  legal: { nameAr: "الإدارة القانونية", nameEn: "Legal Department", description: "الرأي النظامي في العقود والشروط والتعويضات" },
  inspection: { nameAr: "إدارة الرقابة الفنية", nameEn: "Technical Inspection Department", description: "مراجعة السجلات الفنية ومستويات الخدمة" },
  licensing: { nameAr: "إدارة التراخيص والامتثال", nameEn: "Licensing and Compliance Department", description: "التحقق من التزام مقدمي الخدمات بشروط الترخيص" },
} as const;
type DKey = keyof typeof DEPARTMENTS;

// ───────────── complaint stories ─────────────
type Target =
  | "SUBMITTED" | "UNDER_REVIEW" | "REJECTED" | "ASSIGNED" | "UNDER_INVESTIGATION" | "AWAITING_CLARIFICATION"
  | "COMMITTEE_REVIEW" | "DECISION_ISSUED" | "PENDING_IMPLEMENTATION" | "IMPLEMENTATION_REPORTED" | "RESOLVED" | "CLOSED";
type Outcome = "UPHELD" | "PARTIALLY_UPHELD" | "DISMISSED";
type Story = {
  p: PKey; c: CKey; b: number; s: string; d: string; ref?: string;
  target: Target; days: number; tail?: number;
  outcome?: Outcome; dept?: DKey; returned?: boolean; implRejected?: boolean; reassigned?: boolean;
  open?: ("PROV" | "DEPT")[]; files?: number; reject?: string;
};

const S: Story[] = [
  { p: "sahab", c: "billing", b: 0, s: "رسوم تجوال دولي غير مستحقة في فاتورة شهر مايو", d: "ظهرت في فاتورتي رسوم تجوال دولي بقيمة 845 ريالاً رغم أنني لم أغادر المملكة خلال فترة الفاتورة، وتواصلت مع خدمة العملاء مرتين دون حل. أطلب إلغاء الرسوم وإعادة المبلغ المخصوم.", ref: "CR-558120", target: "CLOSED", days: 170, outcome: "UPHELD", dept: "inspection", files: 2 },
  { p: "noor", c: "billing", b: 1, s: "فاتورة كهرباء مرتفعة بشكل غير معتاد", d: "بلغت فاتورة الكهرباء لشهر يونيو 2,340 ريالاً مقارنة بمتوسط 600 ريال للأشهر السابقة، دون أي تغيير في الاستهلاك. أطلب فحص العداد وإعادة احتساب الفاتورة.", ref: "EB-77812", target: "CLOSED", days: 150, outcome: "PARTIALLY_UPHELD", dept: "inspection", files: 1 },
  { p: "naqil", c: "delay", b: 2, s: "إلغاء رحلة دون تعويض أو إعادة حجز", d: "أُلغيت رحلتي الداخلية قبل الإقلاع بساعتين، ولم تُعرض علي رحلة بديلة أو تعويض، واضطررت لشراء تذكرة من ناقل آخر بمبلغ 980 ريالاً.", ref: "PNR-K7Q2LM", target: "CLOSED", days: 128, outcome: "UPHELD", dept: "legal", implRejected: true, files: 2 },
  { p: "rowad", c: "billing", b: 3, s: "خصم رسوم إدارية غير مذكورة في العقد", d: "خُصمت من حسابي رسوم إدارية شهرية بقيمة 35 ريالاً لم ترد في عقد فتح الحساب حسب فهمي، وطلبت إيقافها دون استجابة من الفرع.", target: "CLOSED", days: 112, outcome: "DISMISSED", dept: "legal", files: 1 },
  { p: "bawaba", c: "delay", b: 4, s: "عدم توصيل طلب مدفوع منذ 30 يوماً", d: "اشتريت جهازاً منزلياً بمبلغ 1,450 ريالاً ودفعت القيمة كاملة، ولم يصل الطلب بعد 30 يوماً من الموعد المحدد، ويرفض المتجر رد المبلغ.", ref: "ORD-339201", target: "CLOSED", days: 96, outcome: "UPHELD", files: 1 },
  { p: "naqil", c: "billing", b: 5, s: "رسوم إضافية على الأمتعة رغم تضمينها في التذكرة", d: "فُرضت علي رسوم أمتعة إضافية بقيمة 250 ريالاً عند الصعود إلى الطائرة رغم أن التذكرة تشمل حقيبة بوزن 23 كجم.", ref: "PNR-X2B8RT", target: "CLOSED", days: 84, outcome: "DISMISSED", files: 1 },
  { p: "sahab", c: "outage", b: 6, s: "انقطاع متكرر لخدمة الألياف المنزلية لمدة أسبوعين", d: "تنقطع خدمة الإنترنت المنزلي بالألياف الضوئية عدة مرات يومياً منذ أسبوعين، وفتحت ثلاثة بلاغات فنية دون زيارة فني. أعمل عن بعد وتسبب الانقطاع في تعطل عملي.", ref: "TT-90211", target: "CLOSED", days: 72, outcome: "UPHELD", dept: "inspection", returned: true },
  { p: "bawaba", c: "billing", b: 7, s: "خصم مبلغ الطلب مرتين لطلب واحد", d: "خُصم مبلغ الطلب مرتين من بطاقتي بقيمة إجمالية 798 ريالاً، ولم يُعد المبلغ المكرر رغم إقرار خدمة العملاء بالخطأ.", ref: "ORD-412877", target: "RESOLVED", days: 48, outcome: "UPHELD", files: 2 },
  { p: "rowad", c: "service", b: 8, s: "تأخر إعادة مبلغ عملية شراء مرفوضة", d: "رُفضت عملية شراء إلكترونية لكن المبلغ خُصم من حسابي، ولم يُعد رغم مرور 20 يوم عمل على البلاغ المقدم للمصرف.", ref: "DSP-20931", target: "IMPLEMENTATION_REPORTED", days: 44, outcome: "UPHELD", dept: "licensing" },
  { p: "madar", c: "contract", b: 9, s: "تجديد تلقائي لعقد الباقة دون موافقتي", d: "جُدد اشتراكي في الباقة السنوية تلقائياً لمدة 12 شهراً دون إشعار مسبق أو موافقة مني، ورفضت الشركة الإلغاء إلا بدفع رسوم إنهاء مبكر قدرها 600 ريال.", target: "IMPLEMENTATION_REPORTED", days: 40, outcome: "PARTIALLY_UPHELD", dept: "legal", files: 1 },
  { p: "noor", c: "outage", b: 0, s: "انقطاع الكهرباء عن الحي لأكثر من 18 ساعة", d: "انقطعت الكهرباء عن الحي لأكثر من 18 ساعة متواصلة في ذروة الصيف، ولم تقدم الشركة أي تحديث أو تعويض، وتلفت أدوية تحتاج إلى تبريد.", target: "PENDING_IMPLEMENTATION", days: 58, tail: 20, outcome: "UPHELD", dept: "inspection", files: 1 },
  { p: "sahab", c: "contract", b: 3, s: "تغيير شروط الباقة أثناء مدة العقد", d: "خفّضت الشركة حجم البيانات في باقتي إلى النصف أثناء مدة العقد دون موافقتي، مع بقاء السعر كما هو.", target: "PENDING_IMPLEMENTATION", days: 36, tail: 2, outcome: "UPHELD", dept: "legal", implRejected: true },
  { p: "noor", c: "delay", b: 5, s: "تأخر توصيل التيار الكهربائي لمنزل جديد", d: "أكملت جميع متطلبات توصيل الكهرباء لمنزلي الجديد منذ 45 يوماً، ولم يتم التوصيل رغم أن المدة المعلنة 15 يوماً.", ref: "NC-88213", target: "PENDING_IMPLEMENTATION", days: 28, tail: 3, outcome: "PARTIALLY_UPHELD", dept: "licensing" },
  { p: "naqil", c: "service", b: 2, s: "فقدان أمتعة وعدم الرد على المطالبة", d: "فُقدت حقيبتي في رحلة العودة، وقدمت مطالبة رسمية في المطار منذ 25 يوماً ولم أتلق أي رد أو تعويض حتى الآن.", ref: "BAG-RUH-55120", target: "DECISION_ISSUED", days: 24, tail: 1, outcome: "UPHELD", files: 2 },
  { p: "rowad", c: "contract", b: 6, s: "استمرار احتساب رسوم بطاقة ائتمانية بعد طلب إغلاقها", d: "سددت كامل رصيد البطاقة الائتمانية وطلبت إغلاقها، ولا تزال الرسوم السنوية تُحتسب علي منذ ثلاثة أشهر.", target: "DECISION_ISSUED", days: 21, tail: 0.6, outcome: "DISMISSED", dept: "legal" },
  { p: "sahab", c: "quality", b: 1, s: "ضعف شديد في سرعة الإنترنت عن الباقة المشترك بها", d: "اشتركت في باقة بسرعة 500 ميجابت، ولا تتجاوز السرعة الفعلية 40 ميجابت في جميع الاختبارات على مدى شهر كامل.", target: "COMMITTEE_REVIEW", days: 19, tail: 1.5, outcome: "UPHELD", dept: "inspection", files: 2 },
  { p: "naqil", c: "delay", b: 4, s: "تأخر رحلة 9 ساعات دون رعاية للمسافرين", d: "تأخرت رحلتي 9 ساعات، ولم تُقدَّم وجبات أو سكن للمسافرين كما تنص سياسة حقوق المسافرين المعلنة.", ref: "PNR-M4D9QP", target: "COMMITTEE_REVIEW", days: 17, tail: 0.8, outcome: "UPHELD", returned: true, dept: "legal" },
  { p: "noor", c: "quality", b: 7, s: "تذبذب الجهد الكهربائي وتلف أجهزة منزلية", d: "تسبب تذبذب الجهد الكهربائي في تلف مكيفين وثلاجة، وأفاد فني مستقل بأن السبب ارتفاع مفاجئ في الجهد الواصل للمنزل.", target: "COMMITTEE_REVIEW", days: 15, tail: 2, outcome: "PARTIALLY_UPHELD", dept: "inspection", files: 2 },
  { p: "waha", c: "quality", b: 8, s: "تغيّر لون المياه ورائحتها في المنزل", d: "منذ أسبوع تصل المياه إلى المنزل بلون مائل إلى البني ورائحة غير طبيعية، وقد أبلغت الشركة ولم يحضر أحد لأخذ عينة.", target: "AWAITING_CLARIFICATION", days: 16, tail: 8, dept: "inspection", open: ["DEPT"], files: 1 },
  { p: "madar", c: "billing", b: 9, s: "اشتراك في خدمات محتوى دون طلب", d: "تُخصم من رصيدي رسوم خدمات محتوى ترفيهي لم أشترك فيها، ولم تصلني أي رسالة تأكيد اشتراك.", target: "AWAITING_CLARIFICATION", days: 6, tail: 2, open: ["PROV"] },
  { p: "noor", c: "contract", b: 0, s: "مطالبتي بمديونية المالك السابق عند نقل العداد", d: "عند نقل العداد باسمي طُلب مني سداد مديونية المالك السابق البالغة 3,200 ريال، وهي ليست من مسؤوليتي وفق عقد الإيجار.", target: "AWAITING_CLARIFICATION", days: 9, tail: 3, dept: "legal", open: ["PROV", "DEPT"], files: 1 },
  { p: "waha", c: "contract", b: 1, s: "رفض تقسيط فاتورة متراكمة بسبب خطأ في القراءة", d: "طلبت تقسيط فاتورة متراكمة نتجت عن خطأ في قراءة العداد، ورُفض الطلب مع التهديد بقطع الخدمة خلال أسبوع.", target: "AWAITING_CLARIFICATION", days: 8, tail: 1.5, dept: "legal", open: ["DEPT"] },
  { p: "waha", c: "billing", b: 2, s: "احتساب استهلاك مياه تقديري رغم وجود عداد", d: "تُصدر فواتير المياه بقراءات تقديرية منذ أربعة أشهر رغم سهولة الوصول إلى العداد، وتراكمت فروقات بمبلغ 1,120 ريالاً.", target: "UNDER_INVESTIGATION", days: 14, tail: 1, returned: true, reassigned: true, dept: "inspection", outcome: "PARTIALLY_UPHELD", files: 1 },
  { p: "sahab", c: "service", b: 3, s: "تفعيل خط مفوتر باسمي دون علمي", d: "اكتشفت وجود خط مفوتر مسجل باسمي لم أطلبه، وتراكمت عليه فواتير بقيمة 1,060 ريالاً، وأطالب بإلغائه وإسقاط المديونية.", target: "UNDER_INVESTIGATION", days: 7, tail: 1, files: 1 },
  { p: "rowad", c: "delay", b: 4, s: "تأخر تنفيذ حوالة دولية", d: "أرسلت حوالة دولية قبل 12 يوم عمل، ولم تصل للمستفيد، ولم يقدم المصرف رقم تتبع أو تفسيراً للتأخير.", target: "UNDER_INVESTIGATION", days: 6, tail: 0.5 },
  { p: "naqil", c: "contract", b: 5, s: "رفض استرداد قيمة تذكرة من فئة قابلة للاسترداد", d: "اشتريت تذكرة من فئة قابلة للاسترداد وطلبت الاسترداد قبل الرحلة بأسبوع، فرُفض الطلب دون توضيح السبب.", ref: "PNR-T9H3WX", target: "UNDER_INVESTIGATION", days: 5, tail: 0.4 },
  { p: "madar", c: "service", b: 6, s: "رفض نقل الرقم إلى مشغل آخر", d: "طلبت نقل رقمي إلى مشغل آخر ورُفض الطلب ثلاث مرات بحجة وجود مديونية، رغم سدادي جميع الفواتير وحصولي على مخالصة.", target: "ASSIGNED", days: 3.5, tail: 2.5, files: 1 },
  { p: "madar", c: "quality", b: 7, s: "انقطاع المكالمات المتكرر أثناء الاتصال", d: "تنقطع المكالمات بعد دقيقة إلى دقيقتين بشكل متكرر منذ شهر، وتم تغيير الشريحة دون أي تحسن.", target: "ASSIGNED", days: 2.6, tail: 1.6 },
  { p: "madar", c: "outage", b: 8, s: "انعدام التغطية داخل المنازل في حي سكني جديد", d: "لا تتوفر تغطية للشبكة داخل المنازل في الحي منذ ستة أشهر، رغم وعود الشركة المتكررة بتركيب برج جديد.", target: "ASSIGNED", days: 2, tail: 0.8 },
  { p: "bawaba", c: "quality", b: 9, s: "استلام منتج مختلف عن الوصف المعروض", d: "استلمت منتجاً مختلفاً في المواصفات عما هو معروض في صفحة المنتج، ويطلب المتجر تحميلي تكلفة الشحن للإرجاع.", ref: "ORD-450016", target: "UNDER_REVIEW", days: 3.2, tail: 2.8, files: 2 },
  { p: "waha", c: "outage", b: 0, s: "انقطاع المياه ثلاثة أيام دون إشعار مسبق", d: "انقطعت المياه عن المنزل ثلاثة أيام متتالية دون إشعار مسبق أو توفير بديل، ولم يُجب مركز الاتصال على البلاغات.", target: "UNDER_REVIEW", days: 1, tail: 0.6 },
  { p: "sahab", c: "billing", b: 1, s: "استمرار الفوترة بعد إلغاء الاشتراك", d: "ألغيت اشتراكي في الإنترنت المنزلي وسلّمت الجهاز للفرع، واستمرت الفواتير الشهرية لمدة ثلاثة أشهر بعد الإلغاء.", ref: "CR-601734", target: "SUBMITTED", days: 4, files: 1 },
  { p: "bawaba", c: "contract", b: 2, s: "رفض استرجاع منتج معيب خلال فترة الإرجاع", d: "استلمت هاتفاً به عيب مصنعي واضح وطلبت الإرجاع خلال المدة المعلنة، فرُفض الطلب بحجة أن العبوة فُتحت.", ref: "ORD-461120", target: "SUBMITTED", days: 0.4, files: 1 },
  { p: "waha", c: "service", b: 3, s: "عدم الاستجابة لبلاغ تسرب في الشبكة العامة", d: "يوجد تسرب مياه في الشبكة العامة أمام المنزل منذ ثلاثة أسابيع، وتسبب في تضرر الرصيف وسور المنزل دون استجابة.", target: "SUBMITTED", days: 0.1 },
  { p: "bawaba", c: "service", b: 4, s: "إغلاق الحساب ومصادرة رصيد المحفظة", d: "أُغلق حسابي في المتجر دون سبب واضح، وبه رصيد محفظة بقيمة 520 ريالاً، ولم يُرد المبلغ رغم المطالبة.", target: "REJECTED", days: 52, reject: "تبيّن من المرفقات أن الموضوع منظور حالياً أمام جهة قضائية مختصة، ولا تنظر الهيئة في الشكاوى المنظورة قضائياً. يمكنك تقديم شكوى جديدة بعد صدور الحكم إن لزم." },
  { p: "rowad", c: "service", b: 5, s: "تجميد الحساب بعد طلب تحديث بيانات الهوية", d: "قدمت طلب تحديث بيانات الهوية في المصرف قبل شهر، وجُمّد حسابي دون إشعار رغم تقديم المستندات المطلوبة.", target: "REJECTED", days: 13, reject: "لم يتضح من الشكوى تقديم بلاغ مسبق لدى مقدم الخدمة. يُشترط تقديم الشكوى إلى مقدم الخدمة أولاً ومنحه 10 أيام عمل للمعالجة، ثم التقدم إلى المنصة مع رقم البلاغ." },
];

// ───────────── people ─────────────
const BENEFICIARIES = [
  { fullName: "محمد بن عبدالله العمري", email: "mohammed@example.test", mobile: "0551000001", identityType: "NATIONAL_ID", identityNumber: "1087654321" },
  { fullName: "أمينة يوسف حسن", email: "amina@example.test", mobile: "0551000002", identityType: "IQAMA", identityNumber: "2234567890" },
  { fullName: "John Carter", email: "john@example.test", mobile: "0551000003", identityType: "PASSPORT", identityNumber: "P8812450" },
  { fullName: "سارة بنت محمد القرني", email: "sara.q@example.test", mobile: "0551000004", identityType: "NATIONAL_ID", identityNumber: "1093456712" },
  { fullName: "خالد بن سعد الزهراني", email: "khalid.z@example.test", mobile: "0551000005", identityType: "NATIONAL_ID", identityNumber: "1045678123" },
  { fullName: "هيا بنت فهد المطيري", email: "haya.m@example.test", mobile: "0551000006", identityType: "NATIONAL_ID", identityNumber: "1076543289" },
  { fullName: "ياسر بن ناصر الشمري", email: "yasser.s@example.test", mobile: "0551000007", identityType: "NATIONAL_ID", identityNumber: "1012349876" },
  { fullName: "فاطمة رحمن", email: "fatima.r@example.test", mobile: "0551000008", identityType: "IQAMA", identityNumber: "2456781230" },
  { fullName: "منيرة بنت علي الدوسري", email: "munira.d@example.test", mobile: "0551000009", identityType: "NATIONAL_ID", identityNumber: "1067812345" },
  { fullName: "عمر بن أحمد باوزير", email: "omar.b@example.test", mobile: "0551000010", identityType: "NATIONAL_ID", identityNumber: "1023456781" },
  // Fictional Japanese visitor (demo persona): passport, registered as a visitor, writes in Japanese, interface opens in English.
  { fullName: "Yuki Tanaka", fullNameEn: "Yuki Tanaka", email: "yuki.tanaka@example.test", mobile: "0551000011", identityType: "PASSPORT", identityNumber: "TK0000123", isVisitor: true },
] as const;

async function wipe() {
  // Child tables first. AuditLog is append-only in the app; the seed resets the whole demo database.
  for (const t of ["committeeVote", "attachment", "implementationReport", "decision", "committeeReturn", "investigationReport", "internalNote", "infoRequest", "assignment", "statusHistory", "complaint", "referenceCounter", "notification", "simulatedMessage", "auditLog", "otpCode", "session", "researcherCategory", "user", "serviceProvider", "department", "team", "complaintCategory"] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (db as any)[t].deleteMany();
  }
  await mkdir(UPLOADS, { recursive: true });
  for (const f of await readdir(UPLOADS)) if (f !== ".gitkeep") await rm(path.join(UPLOADS, f));
}

async function main() {
  console.log("Seeding Ensaf demo data…");
  await wipe();
  const hash = await bcrypt.hash(PASSWORD, 10);
  const longAgo = new Date(NOW.getTime() - 200 * DAY);

  // reference data
  const prov: Record<PKey, number> = {} as never;
  for (const [k, v] of Object.entries(PROVIDERS)) prov[k as PKey] = (await db.serviceProvider.create({ data: { ...v, createdAt: longAgo } })).id;
  const cat: Record<CKey, number> = {} as never;
  for (const [k, v] of Object.entries(CATEGORIES)) cat[k as CKey] = (await db.complaintCategory.create({ data: { ...v, createdAt: longAgo } })).id;
  const dep: Record<DKey, number> = {} as never;
  for (const [k, v] of Object.entries(DEPARTMENTS)) dep[k as DKey] = (await db.department.create({ data: { ...v, createdAt: longAgo } })).id;
  const teamA = await db.team.create({ data: { nameAr: "فريق الاتصالات والخدمات المالية", nameEn: "Telecom and Financial Services Team", description: "شكاوى قطاعي الاتصالات والمصارف", createdAt: longAgo } });
  await db.complaintCategory.create({ data: { nameAr: "السلامة والأمان", nameEn: "Safety and security", descriptionEn: "Safety risks caused by the service", description: "مخاطر على السلامة الناتجة عن الخدمة", isActive: false, createdAt: longAgo } });
  const teamB = await db.team.create({ data: { nameAr: "فريق الخدمات العامة والتجارة", nameEn: "Public Services and Commerce Team", description: "شكاوى الطاقة والمياه والنقل والتجارة الإلكترونية", createdAt: longAgo } });
  const teamOf = (p: PKey) => (["sahab", "madar", "rowad"].includes(p) ? teamA.id : teamB.id);

  const mk = (data: Record<string, unknown>) => db.user.create({ data: { passwordHash: hash, createdAt: longAgo, fullNameEn: NAME_EN[data.email as string] ?? null, jobTitleEn: JOB_EN[data.email as string] ?? null, ...data } as never });
  const admin = await mk({ fullName: "نورة بنت سعد العتيبي", email: "admin@ensaf.test", mobile: "0550000001", role: "ADMIN", jobTitle: "مديرة إدارة الشكاوى" });
  await mk({ fullName: "سلطان بن خالد المالكي", email: "sultan.m@ensaf.test", mobile: "0550000002", role: "ADMIN", jobTitle: "مشرف الفرز والإحالة", isActive: false });
  const R = {
    fahad: await mk({ fullName: "فهد بن محمد القحطاني", email: "fahad.q@ensaf.test", mobile: "0550000011", role: "RESEARCHER", teamId: teamA.id, jobTitle: "باحث شكاوى أول" }),
    abdulrahman: await mk({ fullName: "عبدالرحمن بن صالح الحربي", email: "abdulrahman.h@ensaf.test", mobile: "0550000012", role: "RESEARCHER", teamId: teamA.id, jobTitle: "باحث شكاوى" }),
    reem: await mk({ fullName: "ريم بنت عبدالعزيز الشهري", email: "reem.s@ensaf.test", mobile: "0550000013", role: "RESEARCHER", teamId: teamB.id, jobTitle: "باحثة شكاوى أولى" }),
    nouf: await mk({ fullName: "نوف بنت إبراهيم السالم", email: "nouf.s@ensaf.test", mobile: "0550000014", role: "RESEARCHER", teamId: teamB.id, jobTitle: "باحثة شكاوى" }),
  };
  const SPEC: Record<keyof typeof R, CKey[]> = { fahad: ["billing", "outage", "quality"], abdulrahman: ["contract", "service", "delay"], reem: ["billing", "outage", "quality"], nouf: ["delay", "contract", "service"] };
  for (const [k, cats] of Object.entries(SPEC)) await db.researcherCategory.createMany({ data: cats.map((c) => ({ researcherId: R[k as keyof typeof R].id, categoryId: cat[c] })) });
  const D = {
    legal: await mk({ fullName: "خالد بن فيصل الدوسري", email: "legal@ensaf.test", mobile: "0550000021", role: "DEPARTMENT_REP", departmentId: dep.legal, jobTitle: "مستشار قانوني" }),
    inspection: await mk({ fullName: "سارة بنت حمد الزهراني", email: "inspection@ensaf.test", mobile: "0550000022", role: "DEPARTMENT_REP", departmentId: dep.inspection, jobTitle: "مهندسة رقابة فنية" }),
    licensing: await mk({ fullName: "بندر بن عمر الغامدي", email: "licensing@ensaf.test", mobile: "0550000023", role: "DEPARTMENT_REP", departmentId: dep.licensing, jobTitle: "أخصائي امتثال" }),
  };
  const P: Partial<Record<PKey, { id: number }>> = {
    sahab: await mk({ fullName: "ماجد بن سليمان الحربي", email: "rep@sahab-telecom.test", mobile: "0550000031", role: "PROVIDER_REP", providerId: prov.sahab, jobTitle: "مدير الشؤون التنظيمية" }),
    madar: await mk({ fullName: "ليلى بنت أحمد الصالح", email: "rep@madar-mobile.test", mobile: "0550000032", role: "PROVIDER_REP", providerId: prov.madar, jobTitle: "مسؤولة علاقات الجهات التنظيمية" }),
    noor: await mk({ fullName: "هند بنت مشعل المطيري", email: "rep@noor-energy.test", mobile: "0550000033", role: "PROVIDER_REP", providerId: prov.noor, jobTitle: "مديرة تجربة العملاء" }),
    waha: await mk({ fullName: "سعود بن راشد العنزي", email: "rep@alwaha-water.test", mobile: "0550000034", role: "PROVIDER_REP", providerId: prov.waha, jobTitle: "مشرف الشكاوى" }),
    naqil: await mk({ fullName: "ريان بن طلال الجهني", email: "rep@naqil-air.test", mobile: "0550000035", role: "PROVIDER_REP", providerId: prov.naqil, jobTitle: "مدير حقوق المسافرين" }),
    bawaba: await mk({ fullName: "دانة بنت يوسف الخالدي", email: "rep@bawaba-store.test", mobile: "0550000036", role: "PROVIDER_REP", providerId: prov.bawaba, jobTitle: "مسؤولة الامتثال" }),
    rowad: await mk({ fullName: "مازن بن عادل الشهري", email: "rep@alrowad-bank.test", mobile: "0550000037", role: "PROVIDER_REP", providerId: prov.rowad, jobTitle: "مدير حماية العملاء" }),
  };
  const C = [
    await mk({ fullName: "د. عبدالله بن ناصر السبيعي", email: "committee.chair@ensaf.test", mobile: "0550000041", role: "COMMITTEE_MEMBER", jobTitle: "رئيس لجنة النظر في الشكاوى" }),
    await mk({ fullName: "أ. لمياء بنت سعيد الغامدي", email: "lamia.g@ensaf.test", mobile: "0550000042", role: "COMMITTEE_MEMBER", jobTitle: "عضو اللجنة — قانونية" }),
    await mk({ fullName: "م. تركي بن مساعد العنزي", email: "turki.a@ensaf.test", mobile: "0550000043", role: "COMMITTEE_MEMBER", jobTitle: "عضو اللجنة — فني" }),
    await mk({ fullName: "أ. نورة بنت فهد القحطاني", email: "noura.q@ensaf.test", mobile: "0550000044", role: "COMMITTEE_MEMBER", jobTitle: "عضو اللجنة — مالية" }),
  ];
  const B = [];
  for (const b of BENEFICIARIES) B.push(await mk({ ...b, role: "BENEFICIARY" }));

  // ───────────── helpers ─────────────
  const notes: { userId: number; title: string; body: string; link: string; createdAt: Date; isRead: boolean }[] = [];
  const audits: { userId: number | null; action: string; entityType: string; entityId: string; oldValue?: string; newValue?: string; reason?: string; ipAddress: string; createdAt: Date }[] = [];
  const sims: { channel: string; recipient: string; subject?: string; body: string; relatedUserId: number; createdAt: Date }[] = [];
  const notify = (userId: number, title: string, body: string, link: string, at: Date) =>
    notes.push({ userId, title, body, link, createdAt: at, isRead: NOW.getTime() - at.getTime() > 3 * DAY });
  const log = (userId: number | null, action: string, entityType: string, entityId: number, at: Date, extra: { old?: unknown; new?: unknown; reason?: string } = {}) =>
    audits.push({ userId, action, entityType, entityId: String(entityId), oldValue: extra.old ? JSON.stringify(extra.old) : undefined, newValue: extra.new ? JSON.stringify(extra.new) : undefined, reason: extra.reason, ipAddress: "10.20.0." + ((entityId % 200) + 10), createdAt: at });

  async function attach(complaintId: number, uploadedById: number, context: string, at: Date, kind: "pdf" | "png", name: string, lines: string[], extra: { infoRequestId?: number; implementationReportId?: number } = {}) {
    const buf = kind === "pdf" ? makePdf(lines) : makePng(480, 300, complaintId);
    const storedName = `${randomUUID()}.${kind}`;
    await writeFile(path.join(UPLOADS, storedName), buf);
    const a = await db.attachment.create({ data: { complaintId, uploadedById, context, originalName: name, storedName, mimeType: kind === "pdf" ? "application/pdf" : "image/png", sizeBytes: buf.length, createdAt: at, ...extra } });
    log(uploadedById, "FILE_UPLOADED", "Attachment", a.id, at, { new: { complaintId, name, context } });
  }

  const counters: Record<number, number> = {};
  let decisionSeq = 0;
  const outcomeAr: Record<Outcome, string> = { UPHELD: "قبول الشكوى", PARTIALLY_UPHELD: "قبول الشكوى جزئياً", DISMISSED: "عدم قبول الشكوى موضوعاً" };
  const deptQ: Record<DKey, string> = {
    legal: "نأمل إفادتنا بالرأي النظامي حول مدى التزام مقدم الخدمة بالشروط والأحكام المعتمدة فيما يخص موضوع الشكوى، ومدى أحقية المستفيد في الاسترداد أو التعويض.",
    inspection: "نأمل إفادتنا بنتائج مراجعة السجلات الفنية لمقدم الخدمة خلال فترة الواقعة، ومدى مطابقة مستوى الخدمة المقدَّم للمعايير المعتمدة.",
    licensing: "نأمل إفادتنا بمدى التزام مقدم الخدمة بشروط الترخيص المتعلقة بمدد معالجة طلبات العملاء، وهل سبق رصد مخالفات مماثلة.",
  };
  const deptA: Record<DKey, (o?: Outcome) => string> = {
    legal: (o) => o === "DISMISSED"
      ? "بعد مراجعة العقد الموقع والشروط المعلنة، نفيد بأن الإجراء المتخذ يستند إلى بند صريح وافق عليه المستفيد، ولا نرى مخالفة نظامية تستوجب الاسترداد."
      : "بعد مراجعة العقد والشروط المعلنة، نفيد بأن مقدم الخدمة لم يلتزم بواجب الإشعار المسبق المنصوص عليه، ويحق للمستفيد استرداد المبالغ المحصلة دون وجه حق.",
    inspection: (o) => o === "DISMISSED"
      ? "تمت مراجعة سجلات الشبكة والعدادات للفترة المحددة، ولم يُرصد خلل فني أو انحراف عن المعايير المعتمدة."
      : "تمت مراجعة السجلات الفنية للفترة المحددة، ورُصد انخفاض في مستوى الخدمة عن الحدود المعتمدة خلال الفترة محل الشكوى، ومرفق ملخص القراءات.",
    licensing: () => "تبيّن من سجلات الامتثال أن مقدم الخدمة تجاوز المدة النظامية لمعالجة الطلب، ورُصدت حالتان مماثلتان خلال الربع الحالي.",
  };

  // ───────────── play every story ─────────────
  // Submission order = chronological order → reference numbers follow submission time.
  const ordered = S.map((s, i) => ({ s, i })).sort((a, b) => b.s.days - a.s.days);
  for (const { s } of ordered) {
    const beneficiary = B[s.b];
    const providerRep = P[s.p]!;
    const teamId = teamOf(s.p);
    const pool = (teamId === teamA.id ? ["fahad", "abdulrahman"] : ["reem", "nouf"]) as (keyof typeof R)[];
    const rKey = pool.find((k) => SPEC[k].includes(s.c)) ?? pool[0];
    const otherKey = pool.find((k) => k !== rKey)!;
    let researcher = s.reassigned ? R[otherKey] : R[rKey];
    const deptRep = s.dept ? D[s.dept] : null;

    // ops with natural durations (days before the op)
    type Op = [string, number];
    const ops: Op[] = [["SUBMIT", 0]];
    const T = s.target;
    const after = (list: Target[]) => list.includes(T);
    if (T !== "SUBMITTED") ops.push(["SCREEN", 0.4]);
    if (T === "REJECTED") ops.push(["REJECT", 0.6]);
    const assigned = !after(["SUBMITTED", "UNDER_REVIEW", "REJECTED"]);
    if (assigned) ops.push(["ASSIGN", 0.5]);
    const investigated = assigned && T !== "ASSIGNED";
    if (investigated) {
      ops.push(["START", 0.6]);
      if (s.reassigned) ops.push(["REASSIGN", 0.8]);
      if (T === "AWAITING_CLARIFICATION") {
        if (s.open?.includes("PROV")) ops.push(["REQ_PROV", 0.3]);
        else ops.push(["REQ_PROV", 0.3], ["RESP_PROV", 2.5]);
        if (s.dept) ops.push(["REQ_DEPT", 0.6]);
        if (s.dept && !s.open?.includes("DEPT")) ops.push(["RESP_DEPT", 2]);
      } else if (T === "UNDER_INVESTIGATION" && !s.returned) {
        ops.push(["NOTE", 0.6], ["REQ_PROV", 0.4], ["RESP_PROV", 2.6]);
      } else {
        ops.push(["REQ_PROV", 0.3], ["RESP_PROV", 3]);
        if (s.dept) ops.push(["REQ_DEPT", 0.4], ["RESP_DEPT", 2.2]);
        ops.push(["NOTE", 0.5], ["REPORT", 1.2]);
        if (s.returned) ops.push(["RETURN", 2], ["REQ_DEPT2", 0.5], ["RESP_DEPT2", 2], ["REPORT2", 1]);
        if (T === "UNDER_INVESTIGATION") ops.pop(); // returned case stays under investigation
        if (after(["DECISION_ISSUED", "PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"])) ops.push(["DECIDE", 2.5]);
        const upheld = s.outcome !== "DISMISSED";
        if (after(["PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"]) && upheld) {
          ops.push(["SEND_IMPL", 0.6]);
          if (s.implRejected) ops.push(["IMPL_REPORT", 5], ["IMPL_REJECT", 1.2]);
          if (after(["IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"])) ops.push(["IMPL_REPORT", 4]);
          if (after(["RESOLVED", "CLOSED"])) ops.push(["IMPL_VERIFY", 1.3]);
          if (T === "CLOSED") ops.push(["CLOSE", 0.8]);
        }
        if (T === "CLOSED" && !upheld) ops.push(["CLOSE_DISMISSED", 0.7]);
      }
    }
    const natural = ops.reduce((a, [, d]) => a + d, 0);
    const available = s.days - (s.tail ?? 0.3);
    const scale = natural > 0 ? Math.min(1.6, available / natural) : 1;
    let t = new Date(NOW.getTime() - s.days * DAY);
    const submittedAt = new Date(t);
    const year = submittedAt.getFullYear();
    counters[year] = (counters[year] ?? 0) + 1;
    const referenceNo = `ENS-${year}-${String(counters[year]).padStart(6, "0")}`;

    const complaint = await db.complaint.create({
      data: {
        referenceNo, beneficiaryId: beneficiary.id, providerId: prov[s.p], categoryId: cat[s.c], subject: s.s, description: s.d, subjectEn: COMPLAINT_EN[s.s]?.[0] ?? null, descriptionEn: COMPLAINT_EN[s.s]?.[1] ?? null,
        incidentDate: new Date(submittedAt.getTime() - (3 + (s.b % 5)) * DAY), providerReference: s.ref ?? null, status: "SUBMITTED",
        submittedAt, createdAt: submittedAt, updatedAt: submittedAt,
      },
    });
    const id = complaint.id;
    const link = (role: string) => (role === "BENEFICIARY" ? `/beneficiary/complaints/${id}` : role === "ADMIN" ? `/admin/complaints/${id}` : role === "RESEARCHER" ? `/researcher/complaints/${id}` : "");
    let status = "SUBMITTED";
    const hist = async (to: string, actorId: number, isPublic: boolean, comment?: string) => {
      await db.statusHistory.create({ data: { complaintId: id, fromStatus: status === to ? null : status, toStatus: to, actorId, isPublic, comment, createdAt: t } });
      log(actorId, "STATUS_CHANGED", "Complaint", id, t, { old: { status }, new: { status: to }, reason: comment });
      status = to;
    };
    let provReqId: number | null = null;
    let deptReqId: number | null = null;
    let decisionId: number | null = null;
    let reportCount = 0;
    let implReportId: number | null = null;
    let implDue: Date | null = null;
    let closedAt: Date | null = null;
    const outcome = s.outcome ?? "UPHELD";
    const providerName = PROVIDERS[s.p].nameAr;
    const providerNameEn = PROVIDERS[s.p].nameEn;

    for (const [op, dur] of ops) {
      t = new Date(t.getTime() + dur * scale * DAY + (op === "SUBMIT" ? 0 : ((id * 37) % 90) * 60000));
      switch (op) {
        case "SUBMIT": {
          await db.statusHistory.create({ data: { complaintId: id, fromStatus: null, toStatus: "SUBMITTED", actorId: beneficiary.id, isPublic: true, comment: bi("تم استلام الشكوى", "Complaint received"), createdAt: t } });
          log(beneficiary.id, "COMPLAINT_CREATED", "Complaint", id, t, { new: { referenceNo, provider: providerName } });
          for (let f = 0; f < (s.files ?? 0); f++) {
            if (f === 0) await attach(id, beneficiary.id, "COMPLAINT", t, "pdf", s.c === "delay" ? "إيصال الدفع.pdf" : "الفاتورة محل الشكوى.pdf", ["Supporting document (fictional)", `Provider: ${PROVIDERS[s.p].licenseNo}`, `Customer reference: ${s.ref ?? "N/A"}`, `Complaint: ${referenceNo}`, "Amount and dates as described in the complaint."]);
            else await attach(id, beneficiary.id, "COMPLAINT", t, "png", "صورة توضيحية.png", []);
          }
          notify(admin.id, bi("شكوى جديدة", "New complaint"), bi(`وردت الشكوى ${referenceNo} ضد ${providerName}.`, `Complaint ${referenceNo} was received against ${providerNameEn}.`), link("ADMIN"), t);
          notify(beneficiary.id, bi("تم استلام شكواك", "Your complaint was received"), bi(`رقم الشكوى المرجعي ${referenceNo}. سنبلغك بكل تحديث.`, `Your reference number is ${referenceNo}. We will tell you about every update.`), link("BENEFICIARY"), t);
          sims.push({ channel: "SMS", recipient: beneficiary.mobile, body: `إنصاف: تم استلام شكواك برقم ${referenceNo}.`, relatedUserId: beneficiary.id, createdAt: t });
          break;
        }
        case "SCREEN":
          await hist("UNDER_REVIEW", admin.id, true);
          break;
        case "REJECT":
          await hist("REJECTED", admin.id, true, s.reject);
          closedAt = t;
          notify(beneficiary.id, bi("تعذّر قبول شكواك", "Your complaint could not be accepted"), bi(`الشكوى ${referenceNo}: ${s.reject?.slice(0, 80)}…`, `Complaint ${referenceNo}: ${s.reject?.slice(0, 80)}…`), link("BENEFICIARY"), t);
          break;
        case "ASSIGN": {
          const first = s.reassigned ? R[rKey] : researcher;
          await db.assignment.create({ data: { complaintId: id, teamId, researcherId: first.id, assignedById: admin.id, followedRecommendation: (id % 3) !== 0, createdAt: t } });
          if (s.reassigned) researcher = R[rKey];
          await hist("ASSIGNED", admin.id, true, bi(`أُسندت إلى ${teamId === teamA.id ? "فريق الاتصالات والخدمات المالية" : "فريق الخدمات العامة والتجارة"}`, `Assigned to the ${teamId === teamA.id ? "Telecom and Financial Services Team" : "Public Services and Commerce Team"}`));
          log(admin.id, "ASSIGNED", "Complaint", id, t, { new: { researcherId: first.id, teamId } });
          notify(researcher.id, bi("شكوى جديدة مسندة إليك", "New complaint assigned to you"), bi(`أُسندت إليك الشكوى ${referenceNo}.`, `Complaint ${referenceNo} was assigned to you.`), link("RESEARCHER"), t);
          notify(beneficiary.id, bi("شكواك قيد الدراسة", "Your complaint is under study"), bi(`أُحيلت الشكوى ${referenceNo} إلى باحث مختص.`, `Complaint ${referenceNo} has been assigned to a researcher.`), link("BENEFICIARY"), t);
          break;
        }
        case "START":
          await hist("UNDER_INVESTIGATION", researcher.id, false);
          break;
        case "REASSIGN": {
          const to = R[otherKey];
          await db.assignment.create({ data: { complaintId: id, teamId, researcherId: to.id, previousResearcherId: researcher.id, assignedById: admin.id, reason: "إعادة توزيع بسبب إجازة الباحث المسند إليه لمدة أسبوعين", createdAt: t } });
          log(admin.id, "REASSIGNED", "Complaint", id, t, { old: { researcherId: researcher.id }, new: { researcherId: to.id }, reason: "إعادة توزيع بسبب إجازة الباحث" });
          notify(to.id, bi("أُعيد إسناد شكوى إليك", "Complaint reassigned to you"), bi(`أُعيد إسناد الشكوى ${referenceNo} إليك.`, `Complaint ${referenceNo} was reassigned to you.`), link("RESEARCHER"), t);
          researcher = to;
          break;
        }
        case "NOTE":
          await db.internalNote.create({ data: { complaintId: id, authorId: researcher.id, body: "تواصلت مع المستفيد هاتفياً وأكد تاريخ البلاغ الأول لدى مقدم الخدمة، وزوّدني برقم البلاغ المرجعي.", createdAt: t } });
          break;
        case "REQ_PROV": {
          const isOpen = s.open?.includes("PROV");
          const r = await db.infoRequest.create({ data: { complaintId: id, requestedById: researcher.id, targetType: "PROVIDER", providerId: prov[s.p], question: "نأمل تزويدنا بإفادتكم الرسمية حول ما ورد في الشكوى المرفقة، مع إرفاق سجل التواصل مع العميل وكشف الحساب للفترة محل الشكوى.", dueDate: new Date(t.getTime() + 5 * DAY), status: "OPEN", createdAt: t, updatedAt: t } });
          provReqId = r.id;
          if (status === "UNDER_INVESTIGATION") await hist("AWAITING_CLARIFICATION", researcher.id, false, bi("طلب إفادة من مقدم الخدمة", "Response requested from the provider"));
          log(researcher.id, "REQUEST_CREATED", "InfoRequest", r.id, t, { new: { target: "PROVIDER" } });
          notify(providerRep.id, bi("طلب إفادة جديد", "New response request"), bi(`طلب إفادة بشأن الشكوى ${referenceNo}.`, `A response is requested on complaint ${referenceNo}.`), `/provider/requests/${r.id}`, t);
          if (isOpen) break;
          break;
        }
        case "RESP_PROV": {
          if (!provReqId) break;
          const text = outcome === "DISMISSED"
            ? `إشارة إلى طلبكم بخصوص الشكوى رقم ${referenceNo}، نفيدكم بأنه تمت مراجعة سجلات العميل، وتبيّن أن الإجراء تم وفق الشروط والأحكام التي وافق عليها العميل عند الاشتراك، ومرفق نسخة منها وكشف الحساب.`
            : `إشارة إلى طلبكم بخصوص الشكوى رقم ${referenceNo}، نفيدكم بأنه تمت مراجعة سجلات العميل، ونقر بوجود تأخر في معالجة بلاغه بسبب خلل في إجراءات المتابعة الداخلية، ونبدي استعدادنا لمعالجة الموضوع وفق ما تقرره الهيئة.`;
          await db.infoRequest.update({ where: { id: provReqId }, data: { status: "ANSWERED", responseText: text, respondedById: providerRep.id, respondedAt: t, updatedAt: t } });
          await attach(id, providerRep.id, "RESPONSE", t, "pdf", "كشف الحساب وسجل التواصل.pdf", ["Official response (fictional)", PROVIDERS[s.p].licenseNo, `Re: ${referenceNo}`, "Account statement and contact log attached."], { infoRequestId: provReqId });
          log(providerRep.id, "REQUEST_ANSWERED", "InfoRequest", provReqId, t);
          notify(researcher.id, bi("ورد رد على طلب إفادة", "Response received"), bi(`ردّ ${providerName} على طلب الإفادة في الشكوى ${referenceNo}.`, `${providerNameEn} responded to the request on complaint ${referenceNo}.`), link("RESEARCHER"), t);
          if (status === "AWAITING_CLARIFICATION" && !(s.dept && s.open?.includes("DEPT") && deptReqId)) await hist("UNDER_INVESTIGATION", researcher.id, false, bi("اكتملت الإفادات المطلوبة", "All requested responses received"));
          break;
        }
        case "REQ_DEPT":
        case "REQ_DEPT2": {
          const dk: DKey = op === "REQ_DEPT2" ? "legal" : s.dept!;
          const r = await db.infoRequest.create({ data: { complaintId: id, requestedById: researcher.id, targetType: "DEPARTMENT", departmentId: dep[dk], question: deptQ[dk], dueDate: new Date(t.getTime() + 5 * DAY), status: "OPEN", createdAt: t, updatedAt: t } });
          deptReqId = r.id;
          if (status === "UNDER_INVESTIGATION") await hist("AWAITING_CLARIFICATION", researcher.id, false, bi("طلب إفادة من إدارة داخلية", "Response requested from an internal department"));
          log(researcher.id, "REQUEST_CREATED", "InfoRequest", r.id, t, { new: { target: "DEPARTMENT", department: DEPARTMENTS[dk].nameAr } });
          notify(D[dk].id, bi("طلب إفادة جديد", "New response request"), bi(`طلب إفادة بشأن الشكوى ${referenceNo}.`, `A response is requested on complaint ${referenceNo}.`), `/department/requests/${r.id}`, t);
          break;
        }
        case "RESP_DEPT":
        case "RESP_DEPT2": {
          if (!deptReqId) break;
          const dk: DKey = op === "RESP_DEPT2" ? "legal" : s.dept!;
          await db.infoRequest.update({ where: { id: deptReqId }, data: { status: "ANSWERED", responseText: deptA[dk](outcome), respondedById: D[dk].id, respondedAt: t, updatedAt: t } });
          if (dk === "inspection") await attach(id, D[dk].id, "RESPONSE", t, "pdf", "ملخص القراءات الفنية.pdf", ["Technical inspection summary (fictional)", `Complaint ${referenceNo}`, "Service level readings for the incident period."], { infoRequestId: deptReqId });
          log(D[dk].id, "REQUEST_ANSWERED", "InfoRequest", deptReqId, t);
          notify(researcher.id, bi("ورد رد على طلب إفادة", "Response received"), bi(`ردّت ${DEPARTMENTS[dk].nameAr} على طلب الإفادة في الشكوى ${referenceNo}.`, `The ${DEPARTMENTS[dk].nameEn} responded to the request on complaint ${referenceNo}.`), link("RESEARCHER"), t);
          const stillOpen = await db.infoRequest.count({ where: { complaintId: id, status: "OPEN" } });
          if (status === "AWAITING_CLARIFICATION" && stillOpen === 0) await hist("UNDER_INVESTIGATION", researcher.id, false, bi("اكتملت الإفادات المطلوبة", "All requested responses received"));
          break;
        }
        case "REPORT":
        case "REPORT2": {
          const deptPart = s.dept ? `، وإفادة ${DEPARTMENTS[s.dept].nameAr}` : "";
          const findings = outcome === "DISMISSED"
            ? `اطّلع الباحث على الشكوى ومرفقاتها وإفادة ${providerName}${deptPart}. تبيّن أن الإجراء محل الشكوى «${s.s}» متوافق مع الشروط والأحكام المعلنة التي وافق عليها المستفيد، وأن المبالغ المحتسبة مطابقة لسجلات الاستخدام المقدمة، ولم يثبت تقصير من مقدم الخدمة.`
            : outcome === "PARTIALLY_UPHELD"
              ? `اطّلع الباحث على الشكوى ومرفقاتها وإفادة ${providerName}${deptPart}. ثبت تقصير مقدم الخدمة في الإشعار والمعالجة خلال المدة النظامية فيما يخص «${s.s}»، بينما لم يثبت استحقاق كامل المبلغ المطالب به وفق السجلات المقدمة.`
              : `اطّلع الباحث على الشكوى ومرفقاتها وإفادة ${providerName}${deptPart}. تبيّن أن مقدم الخدمة لم يقدّم ما يثبت سلامة إجرائه فيما يخص «${s.s}»، وأن سجلات التواصل تؤكد تقديم المستفيد بلاغاً مسبقاً دون معالجة خلال المدة النظامية.`;
          const action = outcome === "PARTIALLY_UPHELD" ? "إعادة احتساب المبلغ محل الخلاف وإعادة الفرق للمستفيد مع تقديم كشف تفصيلي، خلال 10 أيام عمل." : outcome === "UPHELD" ? "معالجة موضوع الشكوى وإعادة أي مبالغ مستحقة للمستفيد خلال 10 أيام عمل، وتقديم ما يثبت التنفيذ، ومعالجة السبب الجذري لمنع التكرار." : null;
          await db.investigationReport.upsert({
            where: { complaintId: id },
            create: { complaintId: id, researcherId: researcher.id, findings, recommendedOutcome: outcome, recommendationText: outcome === "DISMISSED" ? "يوصي الباحث بعدم قبول الشكوى موضوعاً لعدم ثبوت المخالفة." : `يوصي الباحث بـ${outcomeAr[outcome]} وإلزام مقدم الخدمة بالإجراء التصحيحي الموضح.`, recommendedAction: action, submittedAt: t, createdAt: t, updatedAt: t },
            update: { findings: findings + " واستُكملت الدراسة بإفادة الإدارة القانونية بناءً على طلب اللجنة.", submittedAt: t, updatedAt: t },
          });
          log(researcher.id, "REPORT_SAVED", "InvestigationReport", id, t, { new: { recommendedOutcome: outcome } });
          await hist("COMMITTEE_REVIEW", researcher.id, true, op === "REPORT2" ? bi("أُعيد رفع الشكوى بعد استكمال الدراسة", "Resubmitted to the committee after further study") : bi("رُفعت نتائج الدراسة والتوصية إلى اللجنة", "Findings and recommendation sent to the committee"));
          for (const m of C) notify(m.id, bi("شكوى معروضة على اللجنة", "Complaint before the committee"), bi(`الشكوى ${referenceNo} جاهزة للنظر.`, `Complaint ${referenceNo} is ready for review.`), `/committee/complaints/${id}`, t);
          break;
        }
        case "RETURN": {
          const reason = "نأمل استكمال الدراسة بطلب الرأي النظامي من الإدارة القانونية حول مدى انطباق شروط العقد على الواقعة، قبل إعادة العرض على اللجنة.";
          await db.committeeReturn.create({ data: { complaintId: id, memberId: C[1].id, reason, createdAt: t } });
          await hist("UNDER_INVESTIGATION", C[1].id, false, reason);
          log(C[1].id, "COMMITTEE_RETURN", "Complaint", id, t, { reason });
          await db.investigationReport.update({ where: { complaintId: id }, data: { submittedAt: null } });
          notify(researcher.id, bi("أُعيدت شكوى لاستكمال الدراسة", "Complaint returned for further study"), bi(`أعادت اللجنة الشكوى ${referenceNo}: ${reason.slice(0, 60)}…`, `The committee returned complaint ${referenceNo}: ${reason.slice(0, 60)}…`), link("RESEARCHER"), t);
          break;
        }
        case "DECIDE": {
          decisionSeq++;
          const member = C[decisionSeq % 3];
          const action = outcome === "DISMISSED" ? null : outcome === "PARTIALLY_UPHELD" ? "إعادة احتساب المبلغ محل الخلاف وإعادة الفرق للمستفيد مع تقديم كشف تفصيلي، خلال 10 أيام عمل من تاريخ الإبلاغ." : "معالجة موضوع الشكوى وإعادة جميع المبالغ المستحقة للمستفيد خلال 10 أيام عمل من تاريخ الإبلاغ، وتقديم ما يثبت التنفيذ.";
          const d = await db.decision.create({
            data: {
              complaintId: id, decisionNo: `DEC-${t.getFullYear()}-${String(decisionSeq).padStart(4, "0")}`, outcome,
              decisionText: outcome === "DISMISSED" ? `قررت اللجنة عدم قبول الشكوى المقدمة ضد ${providerName} موضوعاً.` : `قررت اللجنة ${outcomeAr[outcome]} المقدمة ضد ${providerName}، وإلزام مقدم الخدمة بالإجراء التصحيحي المحدد.`,
              justification: outcome === "DISMISSED"
                ? "استناداً إلى نتائج الدراسة والإفادات الواردة، ثبت أن مقدم الخدمة التزم بالشروط والأحكام المعتمدة والمعلنة للمستفيد، ولم يثبت وجود مخالفة تستوجب الإلزام."
                : "استناداً إلى نتائج الدراسة والإفادات الواردة، ثبت تقصير مقدم الخدمة في معالجة بلاغ المستفيد خلال المدة النظامية، وعدم تقديمه ما يثبت سلامة إجرائه، بما يخالف التزامات حماية حقوق المستفيدين.",
              correctiveAction: action, issuedById: member.id, issuedAt: t,
            },
          });
          decisionId = d.id;
          await hist("DECISION_ISSUED", member.id, true, bi(`صدر القرار رقم ${d.decisionNo}`, `Decision ${d.decisionNo} issued`));
          log(member.id, "DECISION_ISSUED", "Decision", d.id, t, { new: { outcome, decisionNo: d.decisionNo } });
          for (const u of [beneficiary.id, researcher.id, admin.id]) notify(u, bi("صدر قرار في الشكوى", "A decision was issued"), bi(`صدر القرار ${d.decisionNo} في الشكوى ${referenceNo}: ${outcomeAr[outcome]}.`, `Decision ${d.decisionNo} was issued on complaint ${referenceNo}: ${OUTCOME_EN[outcome as keyof typeof OUTCOME_EN]}.`), u === beneficiary.id ? link("BENEFICIARY") : u === admin.id ? link("ADMIN") : link("RESEARCHER"), t);
          sims.push({ channel: "EMAIL", recipient: beneficiary.email, subject: `صدر قرار في شكواك ${referenceNo}`, body: `صدر القرار ${d.decisionNo}: ${outcomeAr[outcome]}. يمكنك الاطلاع على القرار ومسوّغاته في المنصة.`, relatedUserId: beneficiary.id, createdAt: t });
          sims.push({ channel: "SMS", recipient: beneficiary.mobile, body: `إنصاف: صدر قرار في شكواك ${referenceNo}.`, relatedUserId: beneficiary.id, createdAt: t });
          break;
        }
        case "SEND_IMPL": {
          implDue = new Date(t.getTime() + 14 * DAY);
          await hist("PENDING_IMPLEMENTATION", admin.id, true, bi("أُبلغ مقدم الخدمة بالقرار ومهلة التنفيذ", "The provider was told about the decision and its deadline"));
          notify(providerRep.id, bi("قرار واجب التنفيذ", "Decision to implement"), bi(`يجب تنفيذ القرار في الشكوى ${referenceNo} قبل ${implDue.toISOString().slice(0, 10)}.`, `The decision on complaint ${referenceNo} must be implemented by ${implDue.toISOString().slice(0, 10)}.`), `/provider/decisions/${id}`, t);
          sims.push({ channel: "EMAIL", recipient: PROVIDERS[s.p].contactEmail, subject: `قرار واجب التنفيذ — ${referenceNo}`, body: "صدر قرار يلزم مقدم الخدمة بإجراء تصحيحي. يرجى الاطلاع عبر بوابة مقدمي الخدمات.", relatedUserId: providerRep.id, createdAt: t });
          break;
        }
        case "IMPL_REPORT": {
          reportCount++;
          const r = await db.implementationReport.create({
            data: {
              complaintId: id, decisionId: decisionId!, submittedById: providerRep.id, createdAt: t,
              description: reportCount === 1 && s.implRejected
                ? "تمت معالجة حساب العميل وفق القرار، ومرفق خطاب الاعتذار المرسل للعميل."
                : "تم تنفيذ القرار بإلغاء المبالغ محل الشكوى وإعادتها إلى حساب العميل، ومرفق إشعار الإيداع وخطاب الاعتذار، كما عُدّل إجراء المتابعة الداخلي لمنع التكرار.",
            },
          });
          implReportId = r.id;
          await attach(id, providerRep.id, "IMPLEMENTATION", t, "pdf", reportCount === 1 && s.implRejected ? "خطاب الاعتذار.pdf" : "إشعار الإيداع.pdf", ["Implementation evidence (fictional)", PROVIDERS[s.p].licenseNo, `Complaint ${referenceNo}`, "Refund transfer confirmation."], { implementationReportId: r.id });
          await hist("IMPLEMENTATION_REPORTED", providerRep.id, false, bi("أبلغ مقدم الخدمة عن التنفيذ", "The provider reported implementation"));
          log(providerRep.id, "IMPLEMENTATION_REPORTED", "ImplementationReport", r.id, t);
          notify(researcher.id, bi("بلاغ تنفيذ بانتظار التحقق", "Implementation report to verify"), bi(`أبلغ ${providerName} عن تنفيذ القرار في الشكوى ${referenceNo}.`, `${providerNameEn} reported implementing the decision on complaint ${referenceNo}.`), link("RESEARCHER"), t);
          break;
        }
        case "IMPL_REJECT": {
          const note = "المستند المرفق لا يثبت إعادة المبلغ إلى المستفيد؛ يرجى إرفاق إشعار الإيداع الذي يوضح المبلغ والتاريخ.";
          await db.implementationReport.update({ where: { id: implReportId! }, data: { status: "REJECTED", reviewedById: researcher.id, reviewNote: note, reviewedAt: t } });
          await hist("PENDING_IMPLEMENTATION", researcher.id, false, note);
          log(researcher.id, "IMPLEMENTATION_REJECTED", "ImplementationReport", implReportId!, t, { reason: note });
          notify(providerRep.id, bi("رُفض بلاغ التنفيذ", "Implementation report rejected"), bi(`رُفض بلاغ التنفيذ في الشكوى ${referenceNo}. ${note}`, `The implementation report on complaint ${referenceNo} was rejected. ${note}`), `/provider/decisions/${id}`, t);
          break;
        }
        case "IMPL_VERIFY": {
          const note = "تم التحقق من إشعار الإيداع ومطابقة المبلغ لما ورد في القرار، وأكد المستفيد استلامه.";
          await db.implementationReport.update({ where: { id: implReportId! }, data: { status: "VERIFIED", reviewedById: researcher.id, reviewNote: note, reviewedAt: t } });
          await hist("RESOLVED", researcher.id, true, note);
          log(researcher.id, "IMPLEMENTATION_VERIFIED", "ImplementationReport", implReportId!, t);
          notify(beneficiary.id, bi("تم تنفيذ القرار", "The decision was implemented"), bi(`تحققنا من تنفيذ القرار في الشكوى ${referenceNo}.`, `We verified that the decision on complaint ${referenceNo} was implemented.`), link("BENEFICIARY"), t);
          notify(admin.id, bi("شكوى جاهزة للإغلاق", "Complaint ready to close"), bi(`تم التحقق من التنفيذ في الشكوى ${referenceNo}.`, `Implementation was verified on complaint ${referenceNo}.`), link("ADMIN"), t);
          break;
        }
        case "CLOSE":
        case "CLOSE_DISMISSED":
          await hist("CLOSED", admin.id, true, op === "CLOSE" ? bi("أُغلقت الشكوى بعد التحقق من تنفيذ القرار", "Closed after the decision was verified as implemented") : bi("أُغلقت الشكوى بعد إبلاغ الأطراف بالقرار", "Closed after all parties were told about the decision"));
          closedAt = t;
          notify(beneficiary.id, bi("أُغلقت شكواك", "Your complaint is closed"), bi(`أُغلقت الشكوى ${referenceNo}. شكراً لثقتك.`, `Complaint ${referenceNo} is closed. Thank you for your trust.`), link("BENEFICIARY"), t);
          sims.push({ channel: "EMAIL", recipient: beneficiary.email, subject: `إغلاق الشكوى ${referenceNo}`, body: "أُغلقت شكواك بعد استكمال جميع الإجراءات.", relatedUserId: beneficiary.id, createdAt: t });
          break;
      }
    }
    await db.complaint.update({
      where: { id },
      data: {
        status,
        teamId: assigned ? teamId : null,
        researcherId: assigned ? researcher.id : null,
        returnCount: s.returned && ops.some(([o]) => o === "RETURN") ? 1 : 0,
        implementationDueDate: implDue,
        closedAt,
        updatedAt: t,
      },
    });
  }

  for (const [y, v] of Object.entries(counters)) await db.referenceCounter.create({ data: { year: Number(y), value: v } });
  // a few login events for realism
  for (const u of [admin, R.fahad, R.reem, C[0], D.legal, P.sahab!]) log(u.id, "LOGIN", "User", u.id, new Date(NOW.getTime() - (u.id % 5) * 3600_000 - 7200_000));
  audits.push({ userId: null, action: "LOGIN_FAILED", entityType: "User", entityId: "", newValue: JSON.stringify({ email: "unknown@example.test" }), ipAddress: "10.20.0.99", createdAt: new Date(NOW.getTime() - 5 * 3600_000) });

  await db.notification.createMany({ data: notes });
  await db.simulatedMessage.createMany({ data: sims });
  await db.auditLog.createMany({ data: audits.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()) });

  const byStatus = await db.complaint.groupBy({ by: ["status"], _count: { _all: true } });
  console.log("Complaints by status:", Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])));
  console.log(`Users: ${await db.user.count()} · Notifications: ${notes.length} · Audit records: ${audits.length}`);
  console.log(`Demo password for every account: ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
