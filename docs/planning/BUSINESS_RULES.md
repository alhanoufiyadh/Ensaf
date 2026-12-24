# Ensaf | إنصاف — Business Rules, Workflow and Assumptions

The PDF describes the process in prose but gives no statuses, roles, time limits or decision types. The page 3 constraint asks the student to close these gaps and state the decisions made. This file records those decisions. Each one is a **reasoned assumption**, not a rule taken from the PDF.

---

## 1. Complaint lifecycle

### 1.1 Review of the proposed lifecycle

The ten statuses proposed by the user were reviewed against the PDF:

| Proposed status | Kept? | Reason |
|---|---|---|
| Submitted | Yes | Entry point |
| Under Review | Yes, renamed **Screening** in Arabic (قيد الفرز) | Distinguishes intake screening from investigation |
| Assigned | Yes | PDF-04: distribution to teams |
| Under Investigation | Yes | PDF-05 |
| Awaiting Clarification | Yes | PDF-05/06. Entered and left **automatically** based on open requests |
| Ready for Committee Review | Yes, as **Committee Review** | PDF-08 |
| Decision Issued | Yes | PDF-09: the point where parties are notified |
| Pending Implementation | Yes | PDF-10 |
| — | **Added: Implementation Reported** | Without it there is no status in which the researcher verifies the provider's report |
| Resolved | Yes, meaning **implementation verified** | Gives verification (user requirement 8) its own step |
| Closed | Yes | PDF-10: "until the complaint is closed" |
| — | **Added: Rejected** | Gap G-11: invalid or out-of-scope complaints need an end state |

"Returned for further investigation" is **not** a status. It is a transition from Committee Review back to Under Investigation, recorded with its reason in the timeline.

### 1.2 Final statuses

| # | Code | Arabic label | Meaning | Visible to beneficiary as |
|---|---|---|---|---|
| 1 | `SUBMITTED` | مقدمة | Received, waiting for screening | مقدمة |
| 2 | `UNDER_REVIEW` | قيد الفرز | Manager is screening it | قيد الفرز |
| 3 | `ASSIGNED` | مسندة | Assigned to a team and researcher | قيد الدراسة |
| 4 | `UNDER_INVESTIGATION` | قيد الدراسة | Researcher is investigating | قيد الدراسة |
| 5 | `AWAITING_CLARIFICATION` | بانتظار الإفادة | At least one information request is open | قيد الدراسة |
| 6 | `COMMITTEE_REVIEW` | معروضة على اللجنة | Waiting for the committee's decision | معروضة على اللجنة |
| 7 | `DECISION_ISSUED` | صدر القرار | Decision recorded and parties notified | صدر القرار |
| 8 | `PENDING_IMPLEMENTATION` | قيد التنفيذ | Provider must carry out the decision | قيد التنفيذ |
| 9 | `IMPLEMENTATION_REPORTED` | تم الإبلاغ عن التنفيذ | Provider reported; waiting for verification | قيد التنفيذ |
| 10 | `RESOLVED` | تم التحقق من التنفيذ | Researcher confirmed implementation | تمت المعالجة |
| 11 | `CLOSED` | مغلقة | Final. No further changes | مغلقة |
| 12 | `REJECTED` | مرفوضة شكلاً | Not accepted at screening. Final | مرفوضة |

Statuses 3–5 and 8–9 are grouped for the beneficiary, so internal steps are not exposed (BR-PRV-02).

### 1.3 Transition table (enforced in one central module)

| # | From | To | Who | Conditions / required input | Side effects |
|---|---|---|---|---|---|
| T1 | — | SUBMITTED | Beneficiary | Valid form; provider and category chosen | Reference number issued; manager notified |
| T2 | SUBMITTED | UNDER_REVIEW | Manager | — (opening "Start screening") | Timeline entry |
| T3 | UNDER_REVIEW | REJECTED | Manager | Reason is mandatory (min. 10 chars) | Beneficiary notified with the reason |
| T4 | UNDER_REVIEW | ASSIGNED | Manager | Team and an active researcher in that team | Researcher notified; beneficiary notified ("قيد الدراسة") |
| T5 | ASSIGNED / UNDER_INVESTIGATION / AWAITING_CLARIFICATION | same status | Manager | Reassign: new researcher + reason | Old and new researcher notified |
| T6 | ASSIGNED | UNDER_INVESTIGATION | Assigned researcher | — | Timeline entry |
| T7 | UNDER_INVESTIGATION | AWAITING_CLARIFICATION | System | Triggered when the researcher creates the first open request | Department / provider notified |
| T8 | AWAITING_CLARIFICATION | UNDER_INVESTIGATION | System | Triggered when the last open request is answered or cancelled | Researcher notified |
| T9 | UNDER_INVESTIGATION | COMMITTEE_REVIEW | Assigned researcher | Findings and recommendation saved; **no open requests** | Committee members notified |
| T10 | COMMITTEE_REVIEW | UNDER_INVESTIGATION | Committee member | Return reason is mandatory | Researcher notified; return count +1 |
| T11 | COMMITTEE_REVIEW | DECISION_ISSUED | Committee member | Outcome, decision text, justification; corrective action required if outcome is Upheld or Partially upheld | Beneficiary, researcher and manager notified; simulated email/SMS logged |
| T12 | DECISION_ISSUED | PENDING_IMPLEMENTATION | Manager | Outcome is Upheld/Partially upheld; implementation due date in the future | Provider notified |
| T13 | DECISION_ISSUED | CLOSED | Manager | Outcome is Dismissed | Beneficiary notified |
| T14 | PENDING_IMPLEMENTATION | IMPLEMENTATION_REPORTED | Provider rep (of the named provider) | Description is mandatory; evidence recommended | Researcher notified |
| T15 | IMPLEMENTATION_REPORTED | PENDING_IMPLEMENTATION | Assigned researcher | Rejection reason is mandatory | Provider notified |
| T16 | IMPLEMENTATION_REPORTED | RESOLVED | Assigned researcher | Verification note | Manager and beneficiary notified |
| T17 | RESOLVED | CLOSED | Manager | Closing note (optional) | Beneficiary notified |
| T18 *(Could)* | SUBMITTED / UNDER_REVIEW | CLOSED (withdrawn) | Beneficiary | Withdrawal reason | Manager notified |

Any other change is refused with the message «لا يمكن تغيير حالة الشكوى من (X) إلى (Y)». Every transition writes a `StatusHistory` row, an `AuditLog` row and notifications **in one database transaction** (NFR-08).

### 1.4 Workflow diagram

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: Beneficiary submits
    SUBMITTED --> UNDER_REVIEW: Manager starts screening
    UNDER_REVIEW --> REJECTED: Manager rejects (reason)
    UNDER_REVIEW --> ASSIGNED: Manager assigns team + researcher
    ASSIGNED --> UNDER_INVESTIGATION: Researcher starts
    UNDER_INVESTIGATION --> AWAITING_CLARIFICATION: First request sent (auto)
    AWAITING_CLARIFICATION --> UNDER_INVESTIGATION: All requests answered (auto)
    UNDER_INVESTIGATION --> COMMITTEE_REVIEW: Researcher submits findings
    COMMITTEE_REVIEW --> UNDER_INVESTIGATION: Committee returns (reason)
    COMMITTEE_REVIEW --> DECISION_ISSUED: Committee decides
    DECISION_ISSUED --> PENDING_IMPLEMENTATION: Upheld: manager sets due date
    DECISION_ISSUED --> CLOSED: Dismissed: manager closes
    PENDING_IMPLEMENTATION --> IMPLEMENTATION_REPORTED: Provider reports
    IMPLEMENTATION_REPORTED --> PENDING_IMPLEMENTATION: Researcher rejects report
    IMPLEMENTATION_REPORTED --> RESOLVED: Researcher verifies
    RESOLVED --> CLOSED: Manager closes
    REJECTED --> [*]
    CLOSED --> [*]
```

---

## 2. Business rules

### 2.1 Authentication (BR-AUTH)

| ID | Rule |
|---|---|
| BR-AUTH-01 | Two login methods are offered to every user: (a) email + password, (b) mobile number + one-time code. This meets PDF-02. |
| BR-AUTH-02 | **Simulation:** OTP codes are not sent by real SMS. The code is stored hashed, written to the simulated outbox and server console, and shown in a clearly labelled «بيئة تجريبية: رمز التحقق هو …» notice on the verification page. A real SMS gateway would be paid and needs a registered sender, so it is out of scope (PDF-26). |
| BR-AUTH-03 | A code is 6 digits, valid for 5 minutes, single use, and invalid after 3 wrong attempts. A new code can be requested after 60 seconds. |
| BR-AUTH-04 | Only beneficiaries can self-register. Staff, department and provider accounts are created by the manager. |
| BR-AUTH-05 | Email and mobile number are unique across all users. |
| BR-AUTH-06 | 5 consecutive failed password attempts lock the account for 15 minutes. |
| BR-AUTH-07 | A national identity login service (e.g. a national single sign-on) is **not** simulated, to avoid implying government affiliation. It is listed as a future integration. |

### 2.2 Complaints (BR-CMP)

| ID | Rule |
|---|---|
| BR-CMP-01 | Reference number format `ENS-YYYY-NNNNNN` (e.g. `ENS-2026-000042`), sequential per calendar year, never reused. |
| BR-CMP-02 | Mandatory fields: provider, category, subject (10–150 chars), description (30–3000 chars), incident date (not in the future, not older than 1 year). |
| BR-CMP-03 | A beneficiary can have at most 3 open complaints against the same provider, to prevent duplicates. |
| BR-CMP-04 | A beneficiary can only see and act on their own complaints. |
| BR-CMP-05 | A complaint in `CLOSED` or `REJECTED` cannot be changed. Attachments cannot be added to it. |
| BR-CMP-06 | Only the assigned researcher can investigate, send requests, write findings and verify implementation. The manager can reassign at any time before Committee Review. |
| BR-CMP-07 | A researcher can only be assigned to a complaint if they are active and belong to the selected team. |

### 2.3 Information requests (BR-REQ)

| ID | Rule |
|---|---|
| BR-REQ-01 | A request targets exactly one party: an internal department **or** the complaint's own service provider. |
| BR-REQ-02 | The due date is 1–30 days ahead. The default is 5 working days. |
| BR-REQ-03 | Request states: `OPEN` → `ANSWERED`, or `OPEN` → `CANCELLED`. One response per request. If more is needed, the researcher sends a new request. |
| BR-REQ-04 | A request is overdue if it is `OPEN` past its due date. Overdue requests are flagged in red in all lists and counted on the dashboard. |
| BR-REQ-05 | A complaint cannot go to the committee while any request is `OPEN`. |

### 2.4 Committee and decisions (BR-DEC)

| ID | Rule |
|---|---|
| BR-DEC-01 | There is one standing committee. Any active committee member can record the committee's decision on its behalf. The member's name is stored. |
| BR-DEC-02 | Outcomes: `UPHELD` (مقبولة), `PARTIALLY_UPHELD` (مقبولة جزئياً), `DISMISSED` (غير مقبولة موضوعاً). |
| BR-DEC-03 | Justification is mandatory (min. 30 chars). Corrective action is mandatory for Upheld / Partially upheld. |
| BR-DEC-04 | A complaint has at most one **final** decision. Returns for investigation are recorded separately and are unlimited, each with a reason. |
| BR-DEC-05 | The committee sees the researcher's recommendation but is not bound by it. |

### 2.5 Implementation follow-up (BR-IMP)

| ID | Rule |
|---|---|
| BR-IMP-01 | The implementation due date is set by the manager (default 14 days). |
| BR-IMP-02 | Only representatives of the named provider can submit implementation reports. |
| BR-IMP-03 | If the researcher rejects a report, the complaint returns to Pending Implementation and the provider must report again. All reports are kept. |
| BR-IMP-04 | Overdue implementation is flagged on the manager and provider dashboards. |

### 2.6 Documents (BR-DOC)

| ID | Rule |
|---|---|
| BR-DOC-01 | Allowed types: PDF, JPG, PNG, DOCX. They are checked by extension **and** by the file's leading bytes. |
| BR-DOC-02 | Maximum 5 MB per file, 5 files per upload. |
| BR-DOC-03 | Files are stored under `storage/uploads/` (not publicly served) with random file names. They are downloaded through an access-checked route. |
| BR-DOC-04 | Attachments cannot be deleted, only added, to preserve the evidence trail. |
| BR-DOC-05 | Visibility: the beneficiary sees their own uploads and the final decision. Providers and departments see the complaint attachments plus those in their own requests. Staff see everything. |

### 2.7 Notifications (BR-NOT)

| ID | Rule |
|---|---|
| BR-NOT-01 | In-app notifications are real and stored in the database. |
| BR-NOT-02 | **Simulation:** email/SMS copies of important notifications (decision issued, OTP, closure) are written to a `SimulatedMessage` table, shown on an "outbox" page. Nothing is actually sent. |
| BR-NOT-03 | Notifications link directly to the related complaint or request. |

### 2.8 Privacy and audit (BR-PRV)

| ID | Rule |
|---|---|
| BR-PRV-01 | Departments and providers see the beneficiary's name and the complaint, but not their identity number, mobile number or email. |
| BR-PRV-02 | The beneficiary sees the grouped public statuses, the decision and its justification, but not internal notes, findings or correspondence. |
| BR-PRV-03 | The audit log is append-only. No role can edit or delete it. |
| BR-PRV-04 | All demo data is fictional. Company names are invented and do not refer to real companies. |

---

## 3. Assumptions (summary)

| ID | Assumption | Why |
|---|---|---|
| A-01 | The authority is a fictional regulator, «الهيئة», covering several service sectors (telecom, utilities, transport, e-commerce). | The PDF does not name the authority or its sector. |
| A-02 | Internal departments and providers log in to their own portals rather than receiving email. | Keeps the correspondence documented inside the system (PDF-07). |
| A-03 | "Work teams" are modelled as teams of researchers. Each complaint is assigned to one team and one lead researcher. | PDF-04/05 mention both teams and "the responsible researcher". |
| A-04 | One committee, no voting or quorum logic. | Not specified. Adding voting would add complexity without a source. |
| A-05 | Complaints are submitted online only. Walk-in or phone intake by staff is out of scope. | The PDF only describes an electronic system. |
| A-06 | Only Arabic UI. English is used in the code and the database. | Arabic-first requirement. A bilingual UI is a future enhancement. |
| A-07 | No beneficiary appeal process after closure. | Not mentioned in the PDF. Listed as a future enhancement. |
| A-08 | Times use the Asia/Riyadh timezone and the Gregorian calendar. | Simplicity. Hijri display is a future enhancement. |
| A-09 | OTP and email/SMS are simulated (BR-AUTH-02, BR-NOT-02). | Allowed by PDF-26. Must be stated in the architecture document. |
| A-10 | "Notify all concerned parties" (PDF-09) means: beneficiary, assigned researcher, manager and, for upheld decisions, the provider. | Defines "concerned parties". |

## 4. Out of scope (stated explicitly to avoid scope creep)

- Real SMS / email delivery, national SSO integration, payments.
- Multi-language UI, Hijri calendar.
- Appeals, complaint merging, satisfaction surveys.
- Automatic escalation or SLA engines (only overdue flags).
- Mobile apps (the web app is responsive instead).
