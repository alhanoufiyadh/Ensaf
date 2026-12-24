# ملحق: المخططات (عربي وإنجليزي)
<!-- en: Appendix: Diagrams (Arabic and English) -->
<!-- code: DOC-DG -->

كل مخطط مولّد من تعريف واحد (`scripts/diagrams-def.mjs`) بنسختين عربية وإنجليزية متطابقتين في البنية والمحتوى. مخططات حالات الاستخدام (01) وسير العمل بممرات السباحة (08) ومصفوفة الصلاحيات (15) مرسومة برموز قياسية (ممثل، حدّ النظام، «include»/«extend»، ممرّات، مصفوفة) في ملفات SVG/HTML قابلة للتعديل؛ والبقية بصيغة Mermaid؛ والتصديرات (SVG وPNG وPDF) في مجلد المخططات من الحزمة. مخططات الكيانات والعلاقات تعرض المفاتيح وقيود التفرد والعلاقات، وسمات الجداول كاملة في قاموس البيانات (الفصل 5). مخطط تدفق البيانات من المستوى 1 مرقّم التدفقات (F1…F39) مع فهرس مرفق في الصفحة نفسها. المعرّفات التقنية (أسماء الجداول والحالات والمسارات) لا تُترجم.

## 1. مخطط حالات الاستخدام | Use Case Diagram

![مخطط حالات الاستخدام](../diagrams/ar/01-use-case.png)

![Use Case Diagram](../diagrams/en/01-use-case.png)

## 2. مخطط البنية التقنية | System Architecture

![مخطط البنية التقنية](../diagrams/ar/02-architecture.png)

![System Architecture](../diagrams/en/02-architecture.png)

## 3. مخطط الكيانات والعلاقات: الهوية والمستخدمون | ERD: Identity and Users

![مخطط الكيانات والعلاقات: الهوية والمستخدمون](../diagrams/ar/03-erd-identity.png)

![ERD: Identity and Users](../diagrams/en/03-erd-identity.png)

## 4. مخطط الكيانات والعلاقات: الشكوى | ERD: Complaint Core

![مخطط الكيانات والعلاقات: الشكوى](../diagrams/ar/04-erd-core.png)

![ERD: Complaint Core](../diagrams/en/04-erd-core.png)

## 5. مخطط الكيانات والعلاقات: الدراسة واللجنة والقرار | ERD: Study, Committee and Decision

![مخطط الكيانات والعلاقات: الدراسة واللجنة والقرار](../diagrams/ar/05-erd-study.png)

![ERD: Study, Committee and Decision](../diagrams/en/05-erd-study.png)

## 6. مخطط الكيانات والعلاقات: النظام والإعدادات | ERD: System and Settings

![مخطط الكيانات والعلاقات: النظام والإعدادات](../diagrams/ar/06-erd-system.png)

![ERD: System and Settings](../diagrams/en/06-erd-system.png)

## 7. دورة حياة الشكوى (مخطط الحالات) | Complaint Lifecycle (State Diagram)

![دورة حياة الشكوى (مخطط الحالات)](../diagrams/ar/07-lifecycle.png)

![Complaint Lifecycle (State Diagram)](../diagrams/en/07-lifecycle.png)

## 8. مخطط سير العمل بحسب الدور | Workflow by Role

![مخطط سير العمل بحسب الدور](../diagrams/ar/08-workflow.png)

![Workflow by Role](../diagrams/en/08-workflow.png)

## 9. مخطط التسلسل: تقديم شكوى بلغة أخرى | Sequence: Submitting a Complaint in Another Language

![مخطط التسلسل: تقديم شكوى بلغة أخرى](../diagrams/ar/09-sequence-submit.png)

![Sequence: Submitting a Complaint in Another Language](../diagrams/en/09-sequence-submit.png)

## 10. مخطط التسلسل: حوكمة اللجنة وإصدار القرار | Sequence: Committee Governance and Decision

![مخطط التسلسل: حوكمة اللجنة وإصدار القرار](../diagrams/ar/10-sequence-committee.png)

![Sequence: Committee Governance and Decision](../diagrams/en/10-sequence-committee.png)

## 11. مخطط النشاط: معالجة الشكوى | Activity: Complaint Handling

![مخطط النشاط: معالجة الشكوى](../diagrams/ar/11-activity-handling.png)

![Activity: Complaint Handling](../diagrams/en/11-activity-handling.png)

## 12. مخطط النشاط: قواعد اللجنة | Activity: Committee Rules

![مخطط النشاط: قواعد اللجنة](../diagrams/ar/12-activity-committee.png)

![Activity: Committee Rules](../diagrams/en/12-activity-committee.png)

## 13. مخطط تدفق البيانات: المستوى 0 | Data Flow: Context (Level 0)

![مخطط تدفق البيانات: المستوى 0](../diagrams/ar/13-dfd-context.png)

![Data Flow: Context (Level 0)](../diagrams/en/13-dfd-context.png)

## 14. مخطط تدفق البيانات: المستوى 1 | Data Flow: Level 1

![مخطط تدفق البيانات: المستوى 1](../diagrams/ar/14-dfd-level1.png)

![Data Flow: Level 1](../diagrams/en/14-dfd-level1.png)

## 15. مخطط الصلاحيات: من يرى ويفعل ماذا | Permissions: Who Can See and Do What

![مخطط الصلاحيات: من يرى ويفعل ماذا](../diagrams/ar/15-permissions.png)

![Permissions: Who Can See and Do What](../diagrams/en/15-permissions.png)

## 16. خريطة التنقل في المنصة | Platform Navigation Map

![خريطة التنقل في المنصة](../diagrams/ar/16-navigation.png)

![Platform Navigation Map](../diagrams/en/16-navigation.png)

## 17. النشر والبنية المستضافة وصول لجنة التحكيم | Hosted Deployment and Judges Access

![النشر والبنية المستضافة وصول لجنة التحكيم](../diagrams/ar/17-deployment.png)

![Hosted Deployment and Judges Access](../diagrams/en/17-deployment.png)

