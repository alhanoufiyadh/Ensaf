### User

جميع مستخدمي النظام بأدوارهم الستة، مع ربط اختياري بفريق أو إدارة أو مقدم خدمة.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `fullName` | نص | نعم |  |
| `fullNameEn` | نص | لا |  |
| `email` | نص | نعم | فريد |
| `mobile` | نص | نعم | فريد |
| `passwordHash` | نص | نعم |  |
| `role` | نص | نعم | BENEFICIARY \| ADMIN \| RESEARCHER \| DEPARTMENT_REP \| PROVIDER_REP \| COMMITTEE_MEMBER |
| `identityType` | نص | لا | NATIONAL_ID \| IQAMA \| PASSPORT (beneficiaries only) |
| `identityNumber` | نص | لا | فريد |
| `jobTitle` | نص | لا |  |
| `jobTitleEn` | نص | لا |  |
| `isActive` | منطقي | نعم | افتراضي: `true` |
| `isVisitor` | منطقي | نعم | افتراضي: `false`، Account created through public registration (not part of the seed); shown as "visitor" to staff |
| `failedLoginCount` | عدد صحيح | نعم | افتراضي: `0` |
| `lockedUntil` | تاريخ ووقت | لا |  |
| `lastLoginAt` | تاريخ ووقت | لا |  |
| `teamId` | عدد صحيح | لا | مفتاح أجنبي → Team |
| `departmentId` | عدد صحيح | لا | مفتاح أجنبي → Department |
| `providerId` | عدد صحيح | لا | مفتاح أجنبي → ServiceProvider |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### Session

جلسات الدخول. يُخزَّن تجزيء (SHA-256) للرمز فقط، ولا يُخزَّن الرمز نفسه.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | نص | نعم | مفتاح أساسي، SHA-256 hash of the random token stored in the cookie |
| `userId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `expiresAt` | تاريخ ووقت | نعم |  |
| `userAgent` | نص | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### OtpCode

رموز التحقق لمرة واحدة للدخول برقم الجوال (مُجزّأة، صلاحية 5 دقائق، 3 محاولات).

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `userId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `codeHash` | نص | نعم |  |
| `expiresAt` | تاريخ ووقت | نعم |  |
| `attempts` | عدد صحيح | نعم | افتراضي: `0` |
| `consumedAt` | تاريخ ووقت | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### ServiceProvider

مقدمو الخدمة الذين تُقدَّم الشكاوى ضدهم (بيانات مرجعية).

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `nameAr` | نص | نعم | فريد |
| `nameEn` | نص | لا | English name, shown when the interface language is English |
| `sector` | نص | نعم | TELECOM \| ENERGY \| WATER \| TRANSPORT \| ECOMMERCE \| BANKING |
| `licenseNo` | نص | نعم | فريد |
| `contactEmail` | نص | نعم |  |
| `isActive` | منطقي | نعم | افتراضي: `true` |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### Department

الإدارات الداخلية في الهيئة التي تُطلب منها الإفادات.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `nameAr` | نص | نعم | فريد |
| `nameEn` | نص | لا | English name, shown when the interface language is English |
| `description` | نص | لا |  |
| `isActive` | منطقي | نعم | افتراضي: `true` |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### Team

فرق العمل التي تُسند إليها الشكاوى.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `nameAr` | نص | نعم | فريد |
| `nameEn` | نص | لا | English name, shown when the interface language is English |
| `description` | نص | لا |  |
| `isActive` | منطقي | نعم | افتراضي: `true` |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### ComplaintCategory

تصنيفات الشكاوى.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `nameAr` | نص | نعم | فريد |
| `nameEn` | نص | لا | English name, shown when the interface language is English |
| `descriptionEn` | نص | لا |  |
| `description` | نص | لا |  |
| `isActive` | منطقي | نعم | افتراضي: `true` |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### ResearcherCategory

تخصصات الباحثين في التصنيفات (تُستخدم في ترشيح الإسناد).

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `researcherId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `categoryId` | عدد صحيح | نعم | مفتاح أجنبي → ComplaintCategory |

### Complaint

الشكوى: الكيان المحوري، وحالتها الحالية ضمن دورة الحياة.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `referenceNo` | نص | نعم | فريد |
| `beneficiaryId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `providerId` | عدد صحيح | نعم | مفتاح أجنبي → ServiceProvider |
| `categoryId` | عدد صحيح | نعم | مفتاح أجنبي → ComplaintCategory |
| `subject` | نص | نعم |  |
| `subjectEn` | نص | لا |  |
| `description` | نص | نعم |  |
| `descriptionEn` | نص | لا |  |
| `originalDescription` | نص | لا | Beneficiary-approved machine translation: `description` then holds the approved translation and these hold the original. |
| `originalSubject` | نص | لا |  |
| `originalLanguage` | نص | لا |  |
| `translationTarget` | نص | لا |  |
| `translatedAt` | تاريخ ووقت | لا |  |
| `incidentDate` | تاريخ ووقت | نعم |  |
| `providerReference` | نص | لا |  |
| `status` | نص | نعم | افتراضي: `"SUBMITTED"`، See src/server/workflow/transitions.ts for the 12 statuses |
| `teamId` | عدد صحيح | لا | مفتاح أجنبي → Team |
| `researcherId` | عدد صحيح | لا | مفتاح أجنبي → User |
| `returnCount` | عدد صحيح | نعم | افتراضي: `0` |
| `implementationDueDate` | تاريخ ووقت | لا |  |
| `researchChecklist` | نص | لا | Researcher investigation checklist (JSON of item keys to true) |
| `submittedAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `closedAt` | تاريخ ووقت | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### ReferenceCounter

عدّاد سنوي لتوليد الأرقام المرجعية للشكاوى والقرارات دون تكرار.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `year` | عدد صحيح | نعم | مفتاح أساسي |
| `value` | عدد صحيح | نعم | افتراضي: `0` |

### StatusHistory

سجل كل تغيير في حالة الشكوى (من، إلى، المنفّذ، التعليق).

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `fromStatus` | نص | لا |  |
| `toStatus` | نص | نعم |  |
| `actorId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `comment` | نص | لا |  |
| `isPublic` | منطقي | نعم | افتراضي: `true` |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### Assignment

سجل الإسناد وإعادة الإسناد، ومدى الالتزام بترشيح النظام.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `teamId` | عدد صحيح | نعم | مفتاح أجنبي → Team |
| `researcherId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `previousResearcherId` | عدد صحيح | لا | مفتاح أجنبي → User |
| `assignedById` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `reason` | نص | لا |  |
| `followedRecommendation` | منطقي | نعم | افتراضي: `false`، true when the manager picked the system's recommended researcher |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### Attachment

المرفقات وسياقها (شكوى، رد، تنفيذ…). الملف نفسه خارج قاعدة البيانات.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `infoRequestId` | عدد صحيح | لا | مفتاح أجنبي → InfoRequest |
| `implementationReportId` | عدد صحيح | لا | مفتاح أجنبي → ImplementationReport |
| `context` | نص | نعم | COMPLAINT \| REQUEST \| RESPONSE \| IMPLEMENTATION |
| `originalName` | نص | نعم |  |
| `storedName` | نص | نعم | فريد |
| `mimeType` | نص | نعم |  |
| `sizeBytes` | عدد صحيح | نعم |  |
| `uploadedById` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### InfoRequest

طلبات الإفادة من الإدارات الداخلية أو مقدم الخدمة، وردودها ومواعيدها.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `requestedById` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `targetType` | نص | نعم | DEPARTMENT \| PROVIDER \| BENEFICIARY |
| `departmentId` | عدد صحيح | لا | مفتاح أجنبي → Department |
| `providerId` | عدد صحيح | لا | مفتاح أجنبي → ServiceProvider |
| `question` | نص | نعم |  |
| `dueDate` | تاريخ ووقت | نعم |  |
| `status` | نص | نعم | افتراضي: `"OPEN"`، OPEN \| ANSWERED \| CANCELLED |
| `responseText` | نص | لا |  |
| `respondedById` | عدد صحيح | لا | مفتاح أجنبي → User |
| `respondedAt` | تاريخ ووقت | لا |  |
| `cancelReason` | نص | لا |  |
| `checklist` | نص | لا | Responder workspace: checklist state (JSON of item keys to true) and the draft reply |
| `draftResponse` | نص | لا |  |
| `reviewStartedAt` | تاريخ ووقت | لا | First time the responder saved work on it (legal queue "Under review") |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### InternalNote

ملاحظات داخلية للباحث لا تظهر للمستفيد.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `authorId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `body` | نص | نعم |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### InvestigationReport

نتائج الدراسة وتوصية الباحث المرفوعة إلى اللجنة.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint، فريد |
| `researcherId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `facts` | نص | لا | Case facts as established by the researcher (the analysis is in findings) |
| `findings` | نص | نعم |  |
| `recommendedOutcome` | نص | نعم | UPHELD \| PARTIALLY_UPHELD \| DISMISSED |
| `recommendationText` | نص | نعم |  |
| `recommendedAction` | نص | لا |  |
| `submittedAt` | تاريخ ووقت | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### CommitteeReturn

إعادات اللجنة للشكوى إلى الباحث مع السبب.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `memberId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `reason` | نص | نعم |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### CommitteeVote



| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `memberId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `outcome` | نص | نعم | UPHELD \| PARTIALLY_UPHELD \| DISMISSED |
| `comment` | نص | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

قيود تفرد مركبة: `(complaintId, memberId)`

### CommitteeDeclaration



| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `memberId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `status` | نص | نعم | CLEAR \| RECUSED |
| `note` | نص | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

قيود تفرد مركبة: `(complaintId, memberId)`

### Decision

قرار اللجنة: النتيجة، النص، المسوّغات، الإجراء التصحيحي.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint، فريد |
| `decisionNo` | نص | نعم | فريد |
| `outcome` | نص | نعم | UPHELD \| PARTIALLY_UPHELD \| DISMISSED |
| `decisionText` | نص | نعم |  |
| `justification` | نص | نعم |  |
| `correctiveAction` | نص | لا |  |
| `issuedById` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `issuedAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### ImplementationReport

بلاغات مقدم الخدمة عن التنفيذ، ونتيجة تحقق الباحث منها.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `complaintId` | عدد صحيح | نعم | مفتاح أجنبي → Complaint |
| `decisionId` | عدد صحيح | نعم | مفتاح أجنبي → Decision |
| `submittedById` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `description` | نص | نعم |  |
| `status` | نص | نعم | افتراضي: `"SUBMITTED"`، SUBMITTED \| VERIFIED \| REJECTED |
| `reviewedById` | عدد صحيح | لا | مفتاح أجنبي → User |
| `reviewNote` | نص | لا |  |
| `reviewedAt` | تاريخ ووقت | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### Notification

الإشعارات داخل النظام.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `userId` | عدد صحيح | نعم | مفتاح أجنبي → User |
| `title` | نص | نعم |  |
| `body` | نص | نعم |  |
| `link` | نص | لا |  |
| `isRead` | منطقي | نعم | افتراضي: `false` |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### SimulatedMessage

صندوق الرسائل المحاكاة (SMS والبريد) — لا يُرسل شيء فعلياً.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `channel` | نص | نعم | SMS \| EMAIL |
| `recipient` | نص | نعم |  |
| `subject` | نص | لا |  |
| `body` | نص | نعم |  |
| `relatedUserId` | عدد صحيح | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### AuditLog

سجل التدقيق: من فعل ماذا ومتى، مع القيم قبل التغيير وبعده.

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | عدد صحيح | نعم | مفتاح أساسي |
| `userId` | عدد صحيح | لا | مفتاح أجنبي → User |
| `action` | نص | نعم |  |
| `entityType` | نص | نعم |  |
| `entityId` | نص | لا |  |
| `oldValue` | نص | لا | JSON: previous values |
| `newValue` | نص | لا | JSON: new values |
| `reason` | نص | لا |  |
| `ipAddress` | نص | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### ComplaintDraft



| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `userId` | عدد صحيح | نعم | مفتاح أساسي، مفتاح أجنبي → User |
| `fields` | نص | لا |  |
| `revision` | عدد صحيح | نعم | افتراضي: `1` |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |

### ComplaintSatisfaction



| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `complaintId` | عدد صحيح | نعم | مفتاح أساسي، مفتاح أجنبي → Complaint |
| `rating` | عدد صحيح | نعم |  |
| `feedback` | نص | لا |  |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### DeadlineReminder



| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `key` | نص | نعم | مفتاح أساسي |
| `createdAt` | تاريخ ووقت | نعم | افتراضي: `now()` |

### AppSetting



| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `key` | نص | نعم | مفتاح أساسي |
| `value` | نص | نعم |  |
| `updatedAt` | تاريخ ووقت | نعم | يُحدَّث تلقائياً |
