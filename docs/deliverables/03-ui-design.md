# تصميم الواجهات والنماذج الأولية
<!-- en: UI Designs / Wireframes -->
<!-- code: DEL-03 -->

## 1. مبادئ التصميم

| المبدأ | التطبيق في إنصاف |
|---|---|
| عربي أولاً | الاتجاه من اليمين لليسار في كل الشاشات، خط IBM Plex Sans Arabic، أرقام لاتينية وتاريخ ميلادي موحد، والرموز المرجعية تُعرض من اليسار لليمين داخل النص العربي. |
| وضوح الحالة | كل شكوى تُعرض بشارة حالة ملونة ورحلة من 6 مراحل؛ المتأخر مميز بالأحمر مع نص يشرح التأخر، وليس باللون وحده. |
| بوابة لكل دور | قائمة جانبية لا تعرض إلا ما يخص الدور؛ الصفحة الرئيسية لكل دور تبدأ بما «يحتاج إجراءً مني». |
| الخطوة التالية ظاهرة | صندوق «الحالة الحالية» يشرح ما يحدث الآن وما الخطوة التالية ومن ينفذها. |
| أخطاء مفهومة | التحقق بجانب الحقل بالعربية، مع الإبقاء على ما أدخله المستخدم بعد أي خطأ. |
| هوية أصلية ومحايدة | لون أخضر داكن مع خلفية رملية فاتحة، أيقونة ميزان، ودون شعارات أو مسميات حكومية، مع تنبيه دائم بأن المشروع تدريبي. |
| بلا زخرفة | لا تدرجات لونية مبالغ فيها ولا رموز تعبيرية؛ المؤشرات أرقام محسوبة مع تعريفها. |

## 2. نظام التصميم

النظام موثق تفاعلياً في الصفحة العامة `/design-system`، ومعرّف في `src/app/globals.css` كرموز Tailwind v4.

| الرمز | القيمة | الاستخدام |
|---|---|---|
| `brand-700` | <span style="display:inline-block;width:14px;height:14px;background:#0b5d45;border-radius:3px;vertical-align:middle"></span> `#0b5d45` | الأزرار الأساسية، الروابط، العناوين |
| `brand-900` | <span style="display:inline-block;width:14px;height:14px;background:#063a2b;border-radius:3px;vertical-align:middle"></span> `#063a2b` | القائمة الجانبية |
| `canvas` | <span style="display:inline-block;width:14px;height:14px;background:#f7f5f0;border:1px solid #ccc;border-radius:3px;vertical-align:middle"></span> `#f7f5f0` | خلفية الصفحات |
| `ink-900` | <span style="display:inline-block;width:14px;height:14px;background:#18212b;border-radius:3px;vertical-align:middle"></span> `#18212b` | النص الأساسي |
| `progress-600` | <span style="display:inline-block;width:14px;height:14px;background:#4a4f9c;border-radius:3px;vertical-align:middle"></span> `#4a4f9c` | حالات الإسناد والمتابعة |
| `warning-600` | <span style="display:inline-block;width:14px;height:14px;background:#94620a;border-radius:3px;vertical-align:middle"></span> `#94620a` | بانتظار الإفادة، قيد التنفيذ |
| `danger-600` | <span style="display:inline-block;width:14px;height:14px;background:#b03a30;border-radius:3px;vertical-align:middle"></span> `#b03a30` | المتأخر، الرفض، الأخطاء |

المكونات المشتركة: الأزرار (أساسي، ثانوي، شبحي، خطر)، الحقول (نص، قائمة، قائمة بحث، تاريخ، رفع ملفات بالسحب)، الشارات، البطاقات، الجداول مع التصفية والتصفح، التبويبات، النوافذ المنبثقة للتأكيد، رسائل التنبيه، الإشعارات العائمة، الرحلة المرئية، السجل الزمني، الهياكل أثناء التحميل، والحالات الفارغة.

## 3. هيكل الشاشات (نماذج أولية منخفضة الدقة)

### 3.1 إطار التطبيق بعد الدخول (سطح المكتب)

<div style="border:1.5px solid #5b6560;border-radius:6px;display:grid;grid-template-columns:1fr 46mm;height:96mm;font-size:8.5pt;color:#3a4653;margin:8px 0 4px">
  <div style="display:grid;grid-template-rows:12mm 1fr">
    <div style="border-bottom:1px dashed #8b939d;display:flex;justify-content:space-between;align-items:center;padding:0 4mm"><span>[الجرس + عدد غير المقروء]&nbsp;&nbsp;[الاسم، الدور ▾]</span><span>☰ (جوال فقط)</span></div>
    <div style="padding:4mm;display:grid;grid-template-rows:auto auto 1fr;gap:3mm">
      <div><b>عنوان الصفحة</b> — وصف مختصر &nbsp;&nbsp;&nbsp; [إجراء رئيسي]</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:2mm"><div style="border:1px solid #b3b9c0;height:13mm;padding:1mm">مؤشر</div><div style="border:1px solid #b3b9c0;padding:1mm">مؤشر</div><div style="border:1px solid #b3b9c0;padding:1mm">مؤشر</div><div style="border:1px solid #b3b9c0;padding:1mm">مؤشر</div></div>
      <div style="border:1px solid #b3b9c0;padding:2mm">[تبويبات] — [بحث وتصفية]<br>جدول: الرقم المرجعي | الموضوع | الجهة | الحالة | آخر تحديث<br>…<br>[تصفح الصفحات]</div>
    </div>
  </div>
  <div style="background:#063a2b;color:#d7ebe1;padding:4mm;border-radius:0 5px 5px 0">شعار إنصاف<br><br><span style="border:1px solid #3f9473;display:block;padding:1.5mm">مساحة العمل: الدور</span><br>• الرئيسية<br>• القائمة 1<br>• القائمة 2<br><br><span style="opacity:.7">تنبيه: مشروع تدريبي</span></div>
</div>
<p class="note" style="text-align:center">الشكل 1 — إطار ثابت لكل الأدوار: قائمة جانبية يميناً، شريط علوي، ومحتوى. على الجوال تتحول القائمة إلى درج يُفتح من زر القائمة.</p>

### 3.2 صفحة تفاصيل الشكوى (مشتركة الهيكل بين الأدوار)

<div style="border:1.5px solid #5b6560;border-radius:6px;padding:4mm;font-size:8.5pt;color:#3a4653;margin:8px 0 4px">
  <div>مسار التنقل › الرقم المرجعي &nbsp; [شارة الحالة]<br><b>عنوان الشكوى</b></div>
  <div style="border:1px solid #b3b9c0;margin:3mm 0;padding:2mm">الرحلة: ① التقديم والفرز — ② الدراسة — ③ اللجنة — ④ القرار — ⑤ التنفيذ — ⑥ الإغلاق<br><span style="background:#eef6f2;display:block;padding:1.5mm;margin-top:1.5mm">الحالة الحالية + الشرح + الخطوة التالية (+ المهلة إن وجدت)</span></div>
  <div style="display:grid;grid-template-columns:1fr 62mm;gap:3mm">
    <div style="display:grid;gap:2mm"><div style="border:1px solid #b3b9c0;padding:2mm">القرار (إن صدر)</div><div style="border:1px solid #b3b9c0;padding:2mm">بيانات الشكوى</div><div style="border:1px solid #b3b9c0;padding:2mm">الإفادات والمراسلات (للموظفين)</div><div style="border:1px solid #b3b9c0;padding:2mm">المستندات</div></div>
    <div style="display:grid;gap:2mm;align-content:start"><div style="border:1.5px solid #0b5d45;padding:2mm"><b>لوحة الإجراء المتاح للدور</b><br>(فرز / إسناد / طلب إفادة / قرار / تنفيذ…)</div><div style="border:1px solid #b3b9c0;padding:2mm">مؤشرات مساندة / سجل الإسناد</div><div style="border:1px solid #b3b9c0;padding:2mm">السجل الزمني</div></div>
  </div>
</div>
<p class="note" style="text-align:center">الشكل 2 — المحتوى في العمود الأيمن (الأوسع) واللوحة الإجرائية في العمود الأيسر. اللوحة لا تعرض إلا الإجراءات المسموحة للدور في الحالة الحالية، فلا تظهر أزرار غير قابلة للتنفيذ.</p>

### 3.3 معالج تقديم الشكوى

<div style="border:1.5px solid #5b6560;border-radius:6px;padding:4mm;font-size:8.5pt;color:#3a4653;margin:8px 0 4px">
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;text-align:center"><div style="border-top:3px solid #0b5d45">① الجهة والتصنيف</div><div style="border-top:3px solid #b3b9c0">② التفاصيل</div><div style="border-top:3px solid #b3b9c0">③ المستندات</div><div style="border-top:3px solid #b3b9c0">④ المراجعة والإرسال</div></div>
  <div style="border:1px solid #b3b9c0;margin-top:3mm;padding:3mm">الخطوة الحالية: الحقول + رسائل التحقق بجانب كل حقل<br><br>[السابق] &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; [التالي ←] / في الخطوة 4: [☐ أقر بصحة البيانات] [إرسال الشكوى]</div>
</div>
<p class="note" style="text-align:center">الشكل 3 — نموذج واحد مقسم إلى أربع خطوات؛ لا تُفقد المدخلات عند التنقل، وأي خطأ من الخادم يعيد المستخدم إلى خطوته.</p>

## 4. خريطة التنقل

```mermaid
flowchart RL
  L[الصفحة العامة /] --> LG[الدخول]
  L --> RG[إنشاء حساب]
  LG --> OTP[الدخول برمز التحقق] --> V[إدخال الرمز]
  LG & V & RG --> H{حسب الدور}
  H --> BH[المستفيد: الرئيسية] --> BN[تقديم شكوى] --> BS[تأكيد بالرقم المرجعي] --> BD
  BH --> BL[شكاواي] --> BD[تفاصيل الشكوى والقرار] --> PR1[طباعة القرار]
  H --> AH[المدير: لوحة المتابعة] --> AL[الشكاوى] --> AD[تفاصيل وإجراءات]
  AH --> AW[توزيع العمل] & AR[التقارير وCSV] & AU[المستخدمون] & AS[البيانات المرجعية] & AA[سجل التدقيق] & AO[الرسائل المحاكاة]
  H --> RH[الباحث: قائمة الأولويات] --> RD[مساحة عمل الشكوى]
  H --> DH[الإدارة: صندوق الطلبات] --> DD[الرد على الطلب]
  H --> PH[مقدم الخدمة: الرئيسية] --> PQ[طلبات الإفادة] --> PD1[الرد]
  PH --> PDC[القرارات والتنفيذ] --> PD2[بلاغ التنفيذ]
  H --> CH[اللجنة: الشكاوى المعروضة] --> CD[المراجعة والقرار]
  CH --> CS[القرارات الصادرة]
```

كل المستخدمين يصلون أيضاً إلى **الإشعارات** و**الملف الشخصي** من الشريط العلوي.

## 5. قائمة الشاشات ووظيفة كل شاشة

| المسار | الشاشة | الدور | الوظيفة |
|---|---|---|---|
| `/` | الصفحة العامة | الجميع | التعريف بالمنصة، خطوات التقديم، القطاعات، إحصاءات حية من قاعدة البيانات مع تعريفها، أسئلة شائعة. |
| `/login` | الدخول | الجميع | البريد وكلمة المرور، والتبديل إلى الدخول بالجوال، وحسابات العرض في بيئة التجربة. |
| `/login/otp`، `/login/otp/verify` | الدخول برمز التحقق | الجميع | طلب الرمز ثم إدخاله، مع عداد إعادة الإرسال وإشعار المحاكاة. |
| `/register` | إنشاء حساب | زائر | تسجيل المستفيد بنوع الهوية المناسب. |
| `/beneficiary` | الرئيسية | المستفيد | عدد المفتوحة والقرارات، وآخر التحديثات على شكاواه. |
| `/beneficiary/complaints/new` | تقديم شكوى | المستفيد | المعالج ذو الخطوات الأربع. |
| `/beneficiary/complaints/[id]/submitted` | التأكيد | المستفيد | الرقم المرجعي وما سيحدث بعد ذلك. |
| `/beneficiary/complaints` | شكاواي | المستفيد | القائمة مع البحث والتبويبات. |
| `/beneficiary/complaints/[id]` | تفاصيل الشكوى | المستفيد | الرحلة، السجل العام، القرار، المستندات، إضافة مستندات. |
| `/admin` | لوحة المتابعة | المدير | 8 مؤشرات، تحتاج إلى انتباه، توزيعات، تعريفات المؤشرات، تبديل الفترة. |
| `/admin/complaints` | الشكاوى | المدير | تبويبات المراحل، بحث وتصفية متقدمة، المتأخر. |
| `/admin/complaints/[id]` | إدارة الشكوى | المدير | الفرز، الرفض، الإسناد بالترشيح، الإحالة، الإغلاق، كل التفاصيل. |
| `/admin/workload` | توزيع العمل | المدير | حمل الباحثين والفرق وقاعدة الترشيح. |
| `/admin/reports` | التقارير | المدير | أداء مقدمي الخدمة، نتائج القرارات، تصدير CSV. |
| `/admin/users`، `/new`، `/[id]` | المستخدمون | المدير | القائمة، الإنشاء، التعديل، التفعيل والتعطيل. |
| `/admin/settings` | البيانات المرجعية | المدير | مقدمو الخدمة، الإدارات، الفرق، التصنيفات. |
| `/admin/audit` | سجل التدقيق | المدير | البحث والتصفية وعرض الفرق بين القيم. |
| `/admin/outbox` | الرسائل المحاكاة | المدير | ما كان سيُرسل عبر SMS والبريد. |
| `/researcher` | قائمة الأولويات | الباحث | الشكاوى التي تحتاج إجراءً مرتبة بنقاط معلنة مع السبب. |
| `/researcher/complaints` | الشكاوى المسندة | الباحث | كل الشكاوى المسندة مع التصفية. |
| `/researcher/complaints/[id]` | مساحة عمل الشكوى | الباحث | بدء الدراسة، الطلبات، الملاحظات، النتائج، التحقق من التنفيذ. |
| `/department`، `/department/requests/[id]` | صندوق الطلبات والرد | ممثل الإدارة | الطلبات حسب الحالة والرد عليها. |
| `/provider` | الرئيسية | مقدم الخدمة | الطلبات المفتوحة والقرارات المطلوب تنفيذها والمتأخر. |
| `/provider/requests`، `/[id]` | طلبات الإفادة | مقدم الخدمة | القائمة والرد. |
| `/provider/decisions`، `/[id]` | القرارات والتنفيذ | مقدم الخدمة | القرار والمهلة وبلاغ التنفيذ وسبب أي رفض سابق. |
| `/committee` | الشكاوى المعروضة | اللجنة | مدة الانتظار وعدد الإعادات. |
| `/committee/complaints/[id]` | المراجعة والقرار | اللجنة | الملف كاملاً، مؤشرات المساندة، نموذج القرار، الإعادة. |
| `/committee/decisions` | القرارات الصادرة | اللجنة | البحث والتصفية حسب النتيجة. |
| `/notifications` | الإشعارات | الجميع | القائمة وتعليم الكل كمقروء. |
| `/profile` | الملف الشخصي | الجميع | البيانات، تغيير الجوال، تغيير كلمة المرور. |
| `/print/complaints/[id]` | ملخص للطباعة | الموظفون | ملخص الشكوى الكامل بترويسة. |
| `/print/decisions/[id]` | القرار للطباعة | أطراف الشكوى | نسخة رسمية من القرار. |
| `/design-system` | نظام التصميم | الجميع | الألوان والمكونات. |
| `/forbidden` | لا صلاحية | الجميع | يظهر عند محاولة فتح بوابة دور آخر. |

## 6. نماذج من الشاشات المنفذة

الصور التالية لقطات حقيقية من النظام التُقطت آلياً أثناء تشغيل الاختبارات الشاملة على نسخة الإنتاج. دليل المستخدم (DEL-08) يعرض باقي الشاشات خطوة بخطوة.

![الصفحة العامة](../screenshots/manual/00-landing.png)

<div class="pb"></div>

![معالج تقديم الشكوى — الخطوة الأولى مع رسائل التحقق](../screenshots/desktop/11-wizard-step1.png)

![مساحة عمل الباحث على شكوى بانتظار الإفادة](../screenshots/manual/31-researcher-workspace.png)

<div class="pb"></div>

### 6.1 التجاوب مع الجوال

<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4mm">
<figure class="shot"><img src="../screenshots/mobile/02-login.png" alt=""><figcaption>الدخول</figcaption></figure>
<figure class="shot"><img src="../screenshots/mobile/11-menu.png" alt=""><figcaption>القائمة كدرج جانبي</figcaption></figure>
<figure class="shot"><img src="../screenshots/mobile/12-wizard.png" alt=""><figcaption>معالج الشكوى</figcaption></figure>
</div>

### 6.2 الوصولية
- كل حقل له تسمية مرتبطة، والحقول الإلزامية مميزة، والأخطاء مربوطة بالحقل (`aria-describedby`) وتُعلن لقارئ الشاشة.
- رابط «تخطَّ إلى المحتوى»، وتركيز مرئي على كل عنصر تفاعلي، وتشغيل كامل بلوحة المفاتيح بما فيه قائمة البحث والنوافذ المنبثقة.
- أسماء الأزرار فريدة وواضحة؛ اكتشف الاختبار الآلي تشابه اسم «إغلاق» بين زر النافذة وزر التأكيد فعُدّل (العيب D-02 في وثيقة الاختبارات).
- الرسوم البيانية مصحوبة بجدول نصي مخفي بصرياً لقارئات الشاشة.

## الواجهة المحدّثة
- التنقّل العام يبرز القسم الظاهر، ويعرض قسم الأسئلة إجابة واحدة في كل مرة.
- ست دوائر قطاعية حول عنوان ثابت. تتوسّع الدائرة المفتوحة نفسها وتحتفظ باختصار تقديم الشكوى.
- تسجيل الدخول 75/25 على الشاشات العريضة وعمود واحد على الجوال. المتتبّع العام للمستفيد أربع مراحل.
