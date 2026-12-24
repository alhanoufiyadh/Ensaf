# مصفوفة تتبع المتطلبات
<!-- en: Requirements Traceability Matrix (RTM) -->
<!-- code: DOC-RTM -->

## 1. كيف تُقرأ المصفوفة

مستويان من التتبع:
1. **متطلبات وثيقة التحدي ← متطلبات إنصاف ← الوثيقة المسلّمة:** يثبت أنه لم يُهمل شيء من التحدي.
2. **المتطلب الوظيفي ← الشاشة ← الوحدة البرمجية ← الاختبار ← النتيجة:** يثبت أن كل ميزة مبنية ومختبرة.

رموز الاختبارات (تفاصيلها في DEL-07): `E2E-01#n` خطوة في السيناريو الشامل؛ `SEC` الأمن عبر المتصفح؛ `INT` التكامل على قاعدة البيانات؛ `T` جدول الانتقالات؛ `V` التحقق من المدخلات؛ `CSV`؛ `UI-01/02` الشاشات على سطح المكتب والجوال؛ `SMK` اختبار الدخان؛ `M` اختبار يدوي موثق. كل النتائج المذكورة من تشغيل فعلي بتاريخ 18 ديسمبر 2026.

## 2. متطلبات وثيقة التحدي

| الرمز | المتطلب في التحدي | متطلبات إنصاف | الوثيقة |
|---|---|---|---|
| PDF-01 | شكاوى المواطنين والمقيمين والزوار ضد مقدمي الخدمة | FR-AUTH-01، FR-BEN-01 (3 أنواع هوية) | SRS، النظام |
| PDF-02 | أكثر من طريقة للدخول والتحقق | FR-AUTH-02/03/04 | SRS §3 (G-01)، البنية §5 |
| PDF-03 | التسجيل والمتابعة وإرفاق المستندات | FR-BEN-01..05/08، FR-SYS-02/04 | النظام، الدليل §3 |
| PDF-04 | إدارة الشكاوى وتوزيعها على الفرق | FR-ADM-01..03/07/11 | النظام، الدليل §4 |
| PDF-05 | طلب الإفادات من الإدارات الداخلية | FR-RES-04/05، FR-DEP-01..03 | النظام، الدليل §5–6 |
| PDF-06 | طلب الإفادات من مقدم الخدمة | FR-RES-04/05، FR-SP-01/02 | النظام، الدليل §7 |
| PDF-07 | توثيق الإجراءات والمراسلات والمستندات | FR-RES-05/07، FR-SYS-02/03/04، FR-ADM-04/10 | قاعدة البيانات، البنية |
| PDF-08 | رفع النتائج للجنة وإصدار القرار | FR-RES-08/09، FR-COM-01..06 | النظام، الدليل §8 |
| PDF-09 | إبلاغ الأطراف بالقرار | FR-FUP-01، FR-BEN-06، FR-SYS-01/07 | النظام |
| PDF-10 | متابعة التنفيذ حتى الإغلاق | FR-ADM-08/09، FR-SP-03/04، FR-RES-10، FR-FUP-02..04 | النظام |
| PDF-11 | سهولة الوصول والكفاءة والشفافية والحوكمة | FR-ADM-05/10/11/12، NFR-02/12 | SRS، البنية §7 |
| PDF-12 | SRS بمتطلبات وظيفية وغير وظيفية | — | DEL-01 |
| PDF-13 | مخططات حالات الاستخدام ومواصفاتها وسيناريوهاتها | — | DEL-02 |
| PDF-14 | تصميم الشاشات وشرح وظيفة كل شاشة | — | DEL-03 §5 |
| PDF-15 | التصميم التقني والبنية والمكونات وعلاقاتها | — | DEL-04 §1–2 |
| PDF-16 | تصميم قاعدة البيانات وERD | — | DEL-05 |
| PDF-17 | مخططات تدفق البيانات والعمليات | — | DEL-04 §3–4 (حالات، DFD 0 و1، تسلسل) |
| PDF-18 | آلية إدارة المستخدمين والصلاحيات | FR-AUTH-07، FR-ADM-06 | DEL-04 §5، وثيقة الصلاحيات |
| PDF-19 | نظام يعمل وقابل للتجربة | كل FR | DEL-06 (README) |
| PDF-20 | سيناريوهات وحالات ونتائج الاختبار والعيوب وإعادة الاختبار | — | DEL-07 |
| PDF-21 | دليل مستخدم بلقطات حقيقية | — | DEL-08 |
| PDF-22 | ترابط المخرجات واتساقها | NFR-12 | هذه المصفوفة + الأجزاء المولدة من الكود |
| PDF-24 | توثيق الفجوات والافتراضات حتى الإغلاق | G-01..G-14، A-01..A-10 | SRS §3، قواعد العمل §10 |
| PDF-25 | بيانات وهمية | FR-SYS-08 | `prisma/seed.ts`، حسابات العرض |
| PDF-26 | محاكاة الخدمات الخارجية وتوثيقها | FR-AUTH-03، FR-SYS-07 | SRS §6، البنية §8 |
| PDF-27 | تطابق الوثائق مع النظام المبني | — | الأجزاء المولدة آلياً (قاموس البيانات، ERD، الحالات، الشاشات، النتائج) |
| PDF-28 | قابلية العرض وذكر التقنيات | NFR-09 | README، البنية §9 |
| PDF-29 | المساهمة الشخصية في كل مرحلة | — | سجل المساهمة (تعبئه الطالبة) |

## 3. المتطلبات الوظيفية ← التنفيذ ← الاختبار

| المتطلب | الشاشة | الوحدة البرمجية | الاختبار | النتيجة |
|---|---|---|---|---|
| FR-AUTH-01 | `/register` | `actions/auth.ts`، `lib/validation.ts` | V (التسجيل ×4)، UI-02a | ناجح |
| FR-AUTH-02 | `/login` | `actions/auth.ts`، `auth/session.ts` | كل اختبارات E2E تدخل بها، SEC-05 | ناجح |
| FR-AUTH-03/04 | `/login/otp`، `/verify` | `actions/auth.ts`، `services/messaging.ts` | SEC-07، UI-02a، M-02 | ناجح (الانتهاء الزمني غير مختبر آلياً) |
| FR-AUTH-05 | `/register`، `/profile` | `auth/password.ts`، `validation.ts` | V (كلمة المرور) | ناجح |
| FR-AUTH-06 | — | `auth/session.ts` | كل E2E (جلسات)، مراجعة الكود | ناجح |
| FR-AUTH-07 | `/forbidden` | `auth/guards.ts` | SEC-01، SEC-02، SEC-06 | ناجح |
| FR-AUTH-08 | `/login` | `actions/auth.ts` | SEC-08 | ناجح |
| FR-AUTH-09 | `/admin/users/[id]` | `actions/admin.ts`، `actions/auth.ts`، `auth/session.ts` | SEC-09 | ناجح |
| FR-AUTH-10 | `/profile` | `actions/account.ts` | UI-02b، SMK | عرض فقط |
| FR-BEN-01 | `/beneficiary/complaints/new` | `ComplaintWizard.tsx`، `actions/workflow.ts` | E2E-01#1–2، V (الشكوى ×5)، M-03 | ناجح |
| FR-BEN-02 | `/…/submitted` | `services/complaints.ts` (`nextReferenceNo`) | E2E-01#2 | ناجح |
| FR-BEN-03/08 | `/beneficiary/complaints` | `services/complaints.ts` | UI-02b، INT (نطاق المستفيد) | ناجح |
| FR-BEN-04 | `/beneficiary/complaints/[id]` | `Journey.tsx`، `Blocks.tsx` | E2E-01#13، UI-02b | ناجح |
| FR-BEN-05 | نفسها | `addComplaintFilesAction` | SMK؛ قصره على المستفيد (العيب D-07) | عرض + مراجعة |
| FR-BEN-06 | `/notifications` | `services/notify.ts` | E2E-01#14 (≥ 4 إشعارات) | ناجح |
| FR-BEN-07 | — | — | — | **غير منفّذ** |
| FR-ADM-01 | `/admin/complaints` | `services/complaints.ts`، `lib/status-groups.ts` | UI-02c، SMK | عرض |
| FR-ADM-02 | `/admin/complaints/[id]` | `startScreeningAction`، `rejectComplaintAction`، المحرك | E2E-01#3، INT-03، T | ناجح |
| FR-ADM-03 | نفسها | `assignComplaintAction`، `services/recommend.ts` | E2E-01#4، M-04 | ناجح |
| FR-ADM-04 | نفسها | `getComplaintDetail` | UI-02c | عرض |
| FR-ADM-05 | `/admin` | `services/analytics.ts` | UI-02c، E2E-01 (لقطة) | عرض |
| FR-ADM-06/07 | `/admin/users`، `/admin/settings` | `actions/admin.ts` | UI-02c، SMK | عرض |
| FR-ADM-08 | `/admin/complaints/[id]` | `sendForImplementationAction` | E2E-01#9، T (خيارات المدير بعد القرار) | ناجح |
| FR-ADM-09 | نفسها | `closeComplaintAction` | E2E-01#12 | ناجح |
| FR-ADM-10 | `/admin/audit` | `services/audit.ts` | E2E-01#14 (سطر لكل انتقال)، INT-01 | ناجح |
| FR-ADM-11 | `/admin/workload` | `services/recommend.ts` | UI-02c | عرض |
| FR-ADM-12 | `/admin/reports`، `/api/reports/*.csv`، `/print/*` | `analytics.ts`، `lib/csv.ts` | CSV ×4، SEC-06، UI-02c | ناجح |
| FR-ADM-13 | `/admin/outbox` | `services/messaging.ts` | E2E-01#2 (الرسالة المحاكاة)، UI-02c | ناجح |
| FR-RES-01 | `/researcher` | `services/priority.ts` | UI-02d، E2E-01 (لقطة) | عرض |
| FR-RES-02 | `/researcher/complaints/[id]` | `startInvestigationAction` | E2E-01#5 | ناجح |
| FR-RES-03 | نفسها، `/api/files/[id]` | `access.ts` | INT (المرفقات) | ناجح |
| FR-RES-04/05 | نفسها | `createInfoRequestAction` (T7 تلقائي) | E2E-01#5–6، V (الطلب) | ناجح |
| FR-RES-06/07 | نفسها | `cancelInfoRequestAction`، `addNoteAction` | SMK | عرض |
| FR-RES-08/09 | نفسها | `saveReportAction` | E2E-01#7 | ناجح |
| FR-RES-10 | نفسها | `reviewImplementationAction` | E2E-01#11؛ مسار الرفض في سيناريو العرض 4 | ناجح (الاعتماد) |
| FR-DEP-01..03 | `/department`، `/department/requests/[id]` | `Requests.tsx`، `respondInfoRequestAction` | UI-02d، INT (نطاق الإدارة) | عرض + نطاق |
| FR-SP-01/02 | `/provider/requests/[id]` | `respondInfoRequestAction` | E2E-01#6، SEC-04 | ناجح |
| FR-SP-03/04 | `/provider/decisions/[id]` | `reportImplementationAction` | E2E-01#10 | ناجح |
| FR-SP-05 | كل صفحات المقدم | `access.ts` | SEC-04، INT (نطاق المقدم ×2) | ناجح |
| FR-COM-01/02 | `/committee`، `/committee/complaints/[id]` | `getComplaintDetail` | UI-02d، E2E-01#8 | ناجح |
| FR-COM-03 | نفسها | `issueDecisionAction` | E2E-01#8، V (القرار)، T | ناجح |
| FR-COM-04 | نفسها | `returnToResearcherAction` | T (سبب إلزامي)؛ بيانات العرض ENS-2026-000018 | قاعدة مختبرة |
| FR-COM-05/06 | `/committee/decisions`، لوحة المساندة | `Panels.tsx` | UI-02d | عرض |
| FR-FUP-01..04 | — | المحرك + `notify.ts` | E2E-01#8–14 | ناجح |
| FR-SYS-01 | `/notifications` | `account.ts`، `notify.ts` | UI-02b | عرض |
| FR-SYS-02 | السجل في كل صفحة شكوى | `StatusHistory` + المحرك | E2E-01#14 (12 خطوة بالترتيب) | ناجح |
| FR-SYS-03 | `/admin/audit` | `audit.ts` | E2E-01#14، INT-01 | ناجح |
| FR-SYS-04 | كل الشاشات بالمرفقات | `services/files.ts`، `/api/files/[id]` | E2E-01#2/6/10، SEC-03، INT | ناجح |
| FR-SYS-05 | — | Prisma + SQLite | كل اختبارات التكامل و E2E | ناجح |
| FR-SYS-06 | كل النماذج | `lib/action.ts`، `validation.ts`، `Form.tsx` | V ×15، E2E-01#1/#10، M-03 | ناجح |
| FR-SYS-07 | `/admin/outbox` | `messaging.ts` | E2E-01#2 | ناجح |
| FR-SYS-08 | — | `prisma/seed.ts` | كل الاختبارات تعتمد عليها | ناجح |
| FR-SYS-09 | — | `transitions.ts`، `engine.ts` | T ×12، INT-01..05 | ناجح |
| FR-SYS-10 | `/design-system` | — | UI-02a | عرض |

«عرض» تعني أن الاختبار الآلي تحقق من أن الشاشة تعمل وتعرض المحتوى دون خطأ، دون تنفيذ كل إجراءاتها آلياً؛ هذه الإجراءات مغطاة في سيناريوهات العرض اليدوية.

## 4. المتطلبات غير الوظيفية

| المتطلب | التحقق | النتيجة |
|---|---|---|
| NFR-01 العربية وRTL | مراجعة بصرية لـ 55 لقطة (سطح مكتب وجوال)؛ العيب D-03 أُصلح | ناجح |
| NFR-02 قلة الخطوات | E2E-01: كل إجراء من صفحة الشكوى مباشرة | ناجح |
| NFR-03 الأمن | SEC-01..08، INT، CSV، مراجعة الترويسات | ناجح |
| NFR-04 الخصوصية | E2E-01#13، INT (المرفقات)، صفحات الطلب دون بيانات الاتصال | ناجح |
| NFR-05 التجاوب | UI-01a..c (جهاز Pixel 7 محاكى، بلا تمرير أفقي) | ناجح |
| NFR-06 التحقق | V، E2E-01 | ناجح |
| NFR-07 الأداء | زمن الاختبارات: كل الصفحات تحمل خلال أقل من ثانية في بناء الإنتاج | ناجح (قياس غير رسمي) |
| NFR-08 الموثوقية | INT-04 (التراجع)، INT-05 (التزامن) | ناجح |
| NFR-09 قابلية النقل | التشغيل الفعلي على macOS بأدوات مجانية | ناجح |
| NFR-10 الصيانة | `tsc --noEmit` بلا أخطاء؛ جدول انتقالات مركزي | ناجح |
| NFR-11 الوصولية | الاختبارات تعتمد على التسميات والأدوار؛ العيب D-02 أُصلح | جزئي (لا اختبار بقارئ شاشة) |
| NFR-12 التتبع | هذه الوثيقة | ناجح |
| NFR-13 الهوية | مراجعة بصرية: لا شعارات حكومية، والتنبيه ظاهر في كل صفحة | ناجح |

## تتبّع التحسينات الإضافية
| المعرّف | التنفيذ | التحقق |
|---|---|---|
| FR-BEN-08/09/10 | نموذج الشكوى وصفحة الحالة | Playwright business tools واختبار اقتراح التصنيف |
| FR-OPS-01 | عامل التذكيرات ومركز الإشعارات | اختبار منع تكرار التذكير وتقييد المستلم |
| FR-REP-01 | واجهة التقارير ونقاط التنزيل المحمية | Playwright صلاحية التنزيل وتوقيع الملفات |
| FR-DEMO-01 | رمز وصول وتشغيل معزول للمحكّم | Playwright الدخول إلى الجولة ومراجعة المعاينة المعزولة |
