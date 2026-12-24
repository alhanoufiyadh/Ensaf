# Demo scenarios — Ensaf | إنصاف

Run `npm run db:reset` before a demo so the seeded stories match the descriptions below. The password for every account is `Ensaf@2026` (see `DEMO_ACCOUNTS.md`). Open each role in a separate browser profile or private window so you can switch between them quickly.

Scenario 1 is also automated as Playwright test **TC-E2E-01** (`tests/e2e/lifecycle.spec.ts`), which drives the UI and checks the database after every step.

---

## Quick evaluator tour (about two minutes)

With `DEMO_EVALUATION=true`, visit `/evaluation` directly. Follow complaint **ENS-2026-000001** through beneficiary tracking, decision **DEC-2026-0001**, the provider’s refund report and the researcher’s verification, then the role, date, and before/after status recorded in the audit trail. This tour uses a curated read-only snapshot generated from the standard fictional seed. It requires no sign-in or reset. For a live workflow across roles, use Scenario 1 below in a dedicated demo database.


## Isolated interactive evaluator

Use the dedicated preview script documented in the README. Open `/evaluation` with that instance's access code. Role access uses standard Ensaf sessions and only accepts active seeded demo users. The guided bar keeps the complaint reference and suggests the next role. Start as the beneficiary and choose Sahab Telecom, then perform the real actions in the order below. Compare the actual case audit with the stored two-minute walkthrough.

The demo clock changes deadline displays within the evaluator session. It does not advance actual timestamps or scheduled reminders. Reset removes new scenario cases and the associated audit projections in the isolated database. Uploaded objects already written to its temporary directory remain until the instance directory is disposed of.

## Scenario 1: A new complaint from submission to closure (about 10 minutes)
**Shows:** the 4-step wizard, the reference number, rule-based assignment, an information request, findings, a committee decision, implementation and verification, and the beneficiary's journey view.

| # | Role (account) | Action | Expected result |
|---|---|---|---|
| 1 | Beneficiary (`mohammed@example.test`) | Click **تقديم شكوى**. Step 1: pick «شركة سحاب للاتصالات» and «الفوترة والرسوم». Try **التالي** with nothing selected first. | Inline errors appear. After you fill in step 1, you move to step 2. |
| 2 | | Step 2: enter the title, details, a date in the last month, and the provider ticket number. Step 3: attach a PDF. Step 4: review, tick the declaration, then **إرسال الشكوى**. | Confirmation page with a reference number `ENS-2026-…`. A notification appears, and simulated SMS and email copies are visible in `/admin/outbox`. |
| 3 | Admin (`admin@ensaf.test`) | Dashboard → **بانتظار الفرز** → open the complaint → **بدء الفرز**. | Status «قيد الفرز». The assignment panel shows **الترشيح** with its rule. |
| 4 | | Keep the recommended researcher → **إسناد الشكوى**. | Status «مسندة». The assignment history records "وفق ترشيح النظام". |
| 5 | Researcher (the assigned one, e.g. `fahad.q@ensaf.test`) | The complaint appears in the priority list with the reason «لم تبدأ الدراسة». Open it → **بدء الدراسة** → send an information request to the provider. | Status changes automatically to «بانتظار الإفادة». |
| 6 | Provider rep (`rep@sahab-telecom.test`) | Home → open request → write the reply and attach a file → **إرسال الرد**. | The researcher is notified. Status returns automatically to «قيد الدراسة». |
| 7 | Researcher | Write findings, choose «قبول الشكوى», add a corrective action → **حفظ ورفع إلى اللجنة**. | Status «معروضة على اللجنة». |
| 8 | Committee (`committee.chair@ensaf.test`) | Open from the queue. Review the findings, the responses and the decision-support panel. The outcome field is pre-filled from the recommendation. Write the text and justification → **إصدار القرار**. | Decision `DEC-2026-…`. The beneficiary, researcher and admin are notified. |
| 9 | Admin | **إحالة القرار للتنفيذ** with the default 14-day deadline. | Status «قيد التنفيذ». The provider gets a notification and a simulated email. |
| 10 | Provider rep | القرارات والتنفيذ → open → try sending without text (shows validation), then describe the action and attach evidence → send. | Status «تم الإبلاغ عن التنفيذ». |
| 11 | Researcher | Verify the evidence → **اعتماد التنفيذ**. | Status «تم التحقق من التنفيذ». |
| 12 | Admin | **إغلاق الشكوى** → confirm. | Status «مغلقة». |
| 13 | Beneficiary | Open the complaint. | The journey is complete, with the decision and its justification and a printable copy. The timeline shows public steps only. |

---

## Scenario 2: Management oversight (about 5 minutes)
**Shows:** the KPI dashboard with definitions, the attention list, overdue tracking, workload, reports, CSV export and the audit trail.

1. As **admin**, open `/admin`. Switch the period (30 days / 90 days / year / all) and note that the figures change. Open **تعريفات المؤشرات** at the bottom.
2. In **تحتاج إلى انتباه**, open **ENS-2026-000008** (Noor Energy, power cut). It is flagged as past its implementation deadline: the journey shows the deadline, and the provider sees a red warning.
3. Click the **طلبات إفادة متأخرة** tile. The complaints list opens filtered by `overdue=1`.
4. Open `/admin/workload`. Researchers above 130% of the average load are highlighted. The recommendation rule is shown.
5. Open `/admin/reports`. Review provider performance (decisions in the beneficiary's favour, average response time, late responses, overdue implementation). Download **أداء المقدمين CSV** and open it in Excel (Arabic displays correctly).
6. Open `/admin/audit`, search `ENS-2026-000008`, and expand **القيم** on a status change to see the old value → new value.

---

## Scenario 3: Committee quality control (about 4 minutes)
**Shows:** returning a case for more study with a reason, consistency checks against past decisions, and a printable decision.

1. As **committee chair**, open `/committee`. **ENS-2026-000018** (Naqil Air, 9-hour delay) is marked «أُعيدت للدراسة مرة».
2. Open **ENS-2026-000017** (Sahab, slow internet). The decision-support panel shows other complaints against Sahab and similar past decisions.
3. Click **إعادة للباحث** and enter what is missing (at least 10 characters). The complaint leaves the queue.
4. As **fahad.q@ensaf.test**, the complaint is at the top of the priority list («أعادتها اللجنة», +40), with the committee's reason shown in a warning banner.
5. Back in the committee view, open `/committee/decisions`, filter by outcome, open a decision, then use **نسخة قابلة للطباعة** to print or save it as a PDF.

---

## Scenario 4: Rejecting an incomplete implementation (about 3 minutes)
**Shows:** that a provider's claim is checked before closure.

1. As **abdulrahman.h@ensaf.test**, open **ENS-2026-000011** (Al-Rowad Bank, delayed refund). Status: «تم الإبلاغ عن التنفيذ».
2. Choose **التنفيذ غير مكتمل**, enter a reason, then **رفض البلاغ**. Status returns to «قيد التنفيذ».
3. As **rep@alrowad-bank.test**, the decision page shows the rejection reason. Submit a new report with evidence.
4. The researcher verifies it, and the admin closes the complaint.

---

## Scenario 5: Privacy and security (about 3 minutes)
**Shows:** role-based and object-level access, login protection and simulated integrations.

1. As **rep@madar-mobile.test**, try to open a Sahab request by its URL (e.g. `/provider/requests/1`). The result is a 404 page, not another provider's data.
2. As **mohammed@example.test**, open `/admin`. You are redirected to the "no permission" page.
3. As a provider or department rep, open a request. You see the beneficiary's name and the complaint, but **no** national ID, mobile number or email.
4. Sign in with a wrong password five times. The account is locked for 15 minutes, and the message suggests one-time-code login instead.
5. Use **رقم الجوال ورمز التحقق** with `0551000001`. The simulated SMS appears on the verify page. Sign in.
6. As admin, open `/admin/outbox` to see every simulated SMS and email (OTP codes are masked).

Automated equivalents: TC-SEC-01 … TC-SEC-09 (steps 4 and 5 are TC-SEC-08 and TC-SEC-07) in `tests/e2e/access.spec.ts`, and the access integration tests in `tests/integration/engine-access.test.ts`.
