# Ensaf | إنصاف — Requirements

Source document: `challenge-7bffc6f831c33bd0db10b5e2-MpxczmRhUanUP5576oGrY.pdf` (3 pages, Arabic).
Status: Phase 1 analysis, pending approval. Version 0.1, 2026-12-18.

Requirement IDs used in this file:

| Prefix | Meaning |
|---|---|
| `PDF-xx` | Requirement stated explicitly in the challenge PDF (the primary source) |
| `FR-<AREA>-xx` | Functional requirement derived for Ensaf |
| `NFR-xx` | Non-functional requirement |
| `DEL-xx` | Required deliverable |

Each FR has a priority. **M** = mandatory, because a PDF requirement depends on it. **S** = should, included today because it strengthens the demo or the defense. **C** = could, built only if time remains.

---

## 1. Explicit requirements extracted from the PDF

### 1.1 Business need (Page 1, sections 1–3)

| ID | Requirement (faithful paraphrase of the Arabic) | Page / section |
|---|---|---|
| PDF-01 | The authority needs an electronic system for citizens, residents and visitors to submit complaints against service providers. | p1 §3 ¶1 |
| PDF-02 | The system must provide **more than one** method for logging in and verifying identity. It must not rely on a single method. | p1 §3 ¶1 |
| PDF-03 | Users must be able to register a complaint, track it, and attach documents and supporting data. | p1 §3 ¶2 |
| PDF-04 | The system must support managing incoming complaints and distributing them to the competent work teams inside the authority. | p1 §3 ¶2 |
| PDF-05 | Work teams must be able to study complaints and request clarifications and documents from internal departments of the authority. | p1 §3 ¶3 |
| PDF-06 | The responsible researcher must be able to request statements and clarifications from the service provider named in the complaint. | p1 §3 ¶3 |
| PDF-07 | The system must document the actions, correspondence and documents related to each complaint. | p1 §3 ¶4 |
| PDF-08 | The system must support preparing study results and recommendations and submitting them to the competent committee for review and a final decision. | p1 §3 ¶4 |
| PDF-09 | When processing ends, all concerned parties must be notified of the decisions issued. | p1 §3 ¶5 |
| PDF-10 | The system must allow follow-up of the actions resulting from a decision until the complaint is closed. | p1 §3 ¶5 |
| PDF-11 | Project goals: easy access to the service, more efficient study of complaints, and stronger transparency and governance in decision-making. | p1 §1 |

### 1.2 What the student must do (Page 1 §4, Page 2 phases 1–5)

| ID | Requirement | Page / section |
|---|---|---|
| PDF-12 | Analyze the need, turn it into clear requirements, and produce an SRS with functional and non-functional requirements. | p2 phase 1 |
| PDF-13 | Produce use case diagrams, use case descriptions and the related scenarios. | p2 phase 1 |
| PDF-14 | Design the proposed screens and interfaces, explaining the function of each screen. | p2 phase 1 |
| PDF-15 | Prepare the technical design and proposed architecture, identifying components and their relationships. | p2 phase 2 |
| PDF-16 | Design the database and the ERD. | p2 phase 2 |
| PDF-17 | Prepare suitable diagrams showing the flow of data and processes. | p2 phase 2 |
| PDF-18 | Explain the mechanism for managing users and permissions. | p2 phase 2 |
| PDF-19 | Build a working system, based on the requirements and design, whose core functions can be run and tried. | p2 phase 3 |
| PDF-20 | Run the tests needed to verify correctness against the requirements. Produce Test Scenarios, Test Cases and Test Results, documenting defects found, corrective actions and re-tests where needed. | p2 phase 4 |
| PDF-21 | Prepare a user manual explaining how to use the system and its screens, supported by real screenshots of the built system and step-by-step explanations. | p2 phase 5 |
| PDF-22 | All outputs must reflect the student's understanding of the business and be linked and consistent with each other. | p1 §4 |

### 1.3 Final deliverables (Page 2 §5)

| ID | Deliverable |
|---|---|
| DEL-01 | System Requirements Specification (SRS) |
| DEL-02 | Use Case Diagrams & Specifications |
| DEL-03 | UI Designs / Wireframes |
| DEL-04 | System Architecture & Design Document |
| DEL-05 | Database Design & ERD |
| DEL-06 | Working Software |
| DEL-07 | Test Scenarios, Test Cases and Test Results |
| DEL-08 | User Manual |

### 1.4 Implementation constraints (Page 2 §6–7, Page 3)

| ID | Constraint | Page |
|---|---|---|
| PDF-23 | Duration is two weeks from receipt. (The student has chosen to finish in one day; this is a personal plan, not a change to scope.) | p2 §6 |
| PDF-24 | Requirements analysis may reveal gaps, ambiguities or incomplete requirements. The student must list them, document them, analyze their impact, complete the requirements or state the assumptions and decisions made, so the system's procedures are complete **from start to complaint closure**. | p3 |
| PDF-25 | Fictional data may be used for development and testing. | p3 |
| PDF-26 | External services that cannot be integrated during the assignment may be simulated, and the simulation must be explained in the documents. | p3 |
| PDF-27 | All documents must match the system that was actually analyzed, designed and built. | p3 |
| PDF-28 | The system must be runnable for a practical demo, and the technologies and tools used must be stated. | p3 |
| PDF-29 | The student must state their **personal contribution** in each phase of the project. | p3 |
| PDF-30 | Evaluation covers the deliverables and documents, a live demo, and a discussion of the student's analysis and design decisions. | p3 note |

### 1.5 What the PDF does NOT specify (gaps — see BUSINESS_RULES.md for the decisions)

| Gap | Impact if left open | Decision |
|---|---|---|
| G-01 Which login methods count as "more than one" | Cannot verify PDF-02 | Email + password **and** mobile number + one-time code (OTP, simulated delivery). BR-AUTH |
| G-02 Whether internal departments and service providers use the system directly or by email | Determines whether portals exist | Both log in with their own portals (requested by user, satisfies PDF-05/06/07 fully). |
| G-03 Complaint statuses and lifecycle | No way to track or close a complaint consistently | 12-status lifecycle with a transition table. BR-WF |
| G-04 Who distributes complaints, and to whom | PDF-04 unverifiable | Complaint Manager assigns to a team and a researcher. |
| G-05 Committee composition and voting | Decision rules unclear | One standing committee. Any committee member records the committee's decision. No voting. |
| G-06 Decision outcomes | Follow-up unclear | Upheld / Partially upheld / Dismissed. Only upheld outcomes need implementation. |
| G-07 How implementation is "followed up" and verified | PDF-10 unverifiable | Provider reports implementation with evidence; researcher verifies or rejects it; manager closes. |
| G-08 Notification channel | PDF-09 unverifiable | In-app notifications (real). Email/SMS delivery is simulated and logged, not sent. |
| G-09 Complaint reference number format | Beneficiary cannot track without it | `ENS-YYYY-NNNNNN`, unique and sequential per year. |
| G-10 Attachment types and size limits | Security and storage risk | PDF, JPG, PNG, DOCX; 5 MB per file; up to 5 files per upload. |
| G-11 Complaints that are out of scope or invalid | Undefined end state | Manager can reject at screening with a mandatory reason (`REJECTED`, terminal). |
| G-12 Time limits (SLA) | No way to detect delays | Due dates on information requests and on implementation; overdue items are flagged. No automatic escalation. |
| G-13 Who can see what | Privacy risk | Role-permission matrix in USER_ROLES.md; providers see only complaints addressed to them. |
| G-14 Visitors have no national ID | Cannot register visitors | Identity type: National ID (citizen), Iqama (resident), Passport (visitor). |

---

## 2. Stakeholders

| Stakeholder | Interest | System user? |
|---|---|---|
| Beneficiary (citizen / resident / visitor) | Fair, transparent handling of the complaint | Yes — Beneficiary role |
| The authority (fictional regulator) | Efficient, governed complaint handling | Through its staff roles |
| Complaint Manager (administrator) | Intake, distribution, oversight, closure | Yes — Admin role |
| Researchers / work teams | Investigate and recommend | Yes — Researcher role |
| Internal departments (e.g. Legal, Licensing, Technical Inspection) | Answer clarification requests | Yes — Department Representative role |
| Service providers (fictional companies) | Respond to complaints, implement decisions | Yes — Provider Representative role |
| Complaints Committee | Final decision | Yes — Committee Member role |
| Evaluators / instructors | Assess the deliverables | No (they watch the demo) |

---

## 3. Functional requirements

### 3.1 Authentication and access (FR-AUTH)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-AUTH-01 | A beneficiary can register with full name, identity type, identity number, mobile number, email and password. | M | PDF-01, PDF-03 |
| FR-AUTH-02 | Any user can log in with email and password. | M | PDF-02 |
| FR-AUTH-03 | Any user can log in with mobile number and a 6-digit one-time code. The code is "delivered" through a simulated SMS channel shown on screen and in the server log. | M | PDF-02, PDF-26 |
| FR-AUTH-04 | Codes expire after 5 minutes, are single-use, and are locked after 3 wrong attempts. | M | PDF-02 |
| FR-AUTH-05 | Passwords are stored as bcrypt hashes and must have at least 8 characters, including letters and digits. | M | NFR-03 |
| FR-AUTH-06 | Sessions are stored in the database, carried in an httpOnly cookie, expire after 8 hours, and are deleted on logout. | M | NFR-03 |
| FR-AUTH-07 | Every page and server action checks the user's role. Unauthorized access returns a 403 page. | M | PDF-18 |
| FR-AUTH-08 | After 5 failed password attempts, the account is locked for 15 minutes. | S | NFR-03 |
| FR-AUTH-09 | Deactivated accounts cannot log in. | M | PDF-18 |
| FR-AUTH-10 | A user can change their own password. | S | |

### 3.2 Beneficiary portal (FR-BEN)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-BEN-01 | Submit a complaint: service provider, category, subject, description, incident date, optional provider reference (e.g. invoice or account number), and attachments. | M | PDF-01, PDF-03 |
| FR-BEN-02 | On submission, the system issues a unique reference number (`ENS-YYYY-NNNNNN`) and shows a confirmation. | M | PDF-03 |
| FR-BEN-03 | List own complaints with reference number, provider, current status and last update. | M | PDF-03 |
| FR-BEN-04 | View complaint details: a public timeline of statuses, own attachments and the final decision with its justification. Internal notes and internal correspondence are hidden. | M | PDF-03, PDF-09 |
| FR-BEN-05 | Add supporting documents to an open complaint. | S | PDF-03 |
| FR-BEN-06 | Receive in-app notifications on every public status change and on the decision. | M | PDF-09 |
| FR-BEN-07 | Withdraw a complaint before investigation starts. | C | G-03 |
| FR-BEN-08 | Look up a complaint's status by reference number (while logged in). | S | PDF-03 |

### 3.3 Complaint management — Complaint Manager (FR-ADM)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-ADM-01 | View all complaints in a table with search (reference, beneficiary name, subject), filters (status, provider, category, team, researcher, date range) and sorting (date, status, last update). | M | PDF-04 |
| FR-ADM-02 | Screen a new complaint: accept it for processing, or reject it with a mandatory reason. | M | PDF-04, G-11 |
| FR-ADM-03 | Assign a complaint to a team and a researcher, and reassign it with a reason. | M | PDF-04 |
| FR-ADM-04 | View any complaint's full details, including internal correspondence, findings, decision and audit trail. | M | PDF-07 |
| FR-ADM-05 | Dashboard: counts by status, new this week, overdue requests, average days to close, complaints by provider. | S | PDF-11 |
| FR-ADM-06 | Manage users: create, edit, activate/deactivate, set role, link to a team, department or provider. | M | PDF-18 |
| FR-ADM-07 | Manage reference data: service providers, internal departments, teams and complaint categories. | S | PDF-04 |
| FR-ADM-08 | After a decision is issued, set the implementation due date and send it to the provider (Decision Issued → Pending Implementation), or close a dismissed complaint. | M | PDF-09, PDF-10 |
| FR-ADM-09 | Close a complaint whose implementation has been verified. | M | PDF-10 |
| FR-ADM-10 | View the system-wide audit log, filtered by user, action and date. | S | PDF-07, PDF-11 |

### 3.4 Researcher workspace (FR-RES)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-RES-01 | List complaints assigned to me, with status and overdue flags. | M | PDF-05 |
| FR-RES-02 | Start the investigation of an assigned complaint (Assigned → Under Investigation). | M | PDF-05 |
| FR-RES-03 | View all complaint details and open or download every attachment. | M | PDF-05 |
| FR-RES-04 | Send an information request to an internal department or to the complaint's service provider, with a question, a due date and optional attachments. | M | PDF-05, PDF-06 |
| FR-RES-05 | View responses and their attachments in one correspondence thread per complaint. | M | PDF-07 |
| FR-RES-06 | Cancel an open request with a reason. | S | |
| FR-RES-07 | Record internal notes on the complaint (visible to staff only). | S | PDF-07 |
| FR-RES-08 | Write and save draft investigation findings and a recommendation (recommended outcome + text). | M | PDF-08 |
| FR-RES-09 | Submit the case to the committee. This is blocked while any request is still open. | M | PDF-08 |
| FR-RES-10 | Verify a provider's implementation report: accept it (→ Resolved) or reject it with a reason (→ Pending Implementation). | M | PDF-10 |

### 3.5 Internal department portal (FR-DEP)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-DEP-01 | List the information requests addressed to my department (open, answered, overdue). | M | PDF-05 |
| FR-DEP-02 | View the request and the complaint summary needed to answer it. Beneficiary contact details are hidden. | M | PDF-05 |
| FR-DEP-03 | Submit a response with text and attachments. | M | PDF-05, PDF-07 |

### 3.6 Service provider portal (FR-SP)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-SP-01 | List information requests addressed to my organization. | M | PDF-06 |
| FR-SP-02 | Submit an official response with attachments. | M | PDF-06 |
| FR-SP-03 | List decisions that require implementation by my organization, with their due dates. | M | PDF-09, PDF-10 |
| FR-SP-04 | Submit an implementation report with a description and evidence. | M | PDF-10 |
| FR-SP-05 | See only complaints that concern my organization, and only the fields needed. | M | NFR-04 |

### 3.7 Committee portal (FR-COM)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-COM-01 | List cases awaiting committee review. | M | PDF-08 |
| FR-COM-02 | Review the full case: complaint, attachments, correspondence, findings and recommendation. | M | PDF-08 |
| FR-COM-03 | Issue a final decision: outcome (Upheld / Partially upheld / Dismissed), decision text, mandatory justification and, if upheld, the required corrective action. | M | PDF-08 |
| FR-COM-04 | Return a case to the researcher for further investigation with a mandatory reason. | M | PDF-08 |
| FR-COM-05 | View past decisions. | S | PDF-11 |

### 3.8 Decision follow-up and closure (FR-FUP)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-FUP-01 | When a decision is issued, the beneficiary, the provider (if upheld), the researcher and the manager are notified. | M | PDF-09 |
| FR-FUP-02 | Track the implementation status of each upheld decision against its due date. | M | PDF-10 |
| FR-FUP-03 | The researcher verifies the implementation (see FR-RES-10). | M | PDF-10 |
| FR-FUP-04 | The manager closes the complaint; the beneficiary is notified. | M | PDF-10 |

### 3.9 Cross-cutting features (FR-SYS)

| ID | Requirement | Pri | Source |
|---|---|---|---|
| FR-SYS-01 | In-app notification center with an unread count and mark-as-read. | M | PDF-09 |
| FR-SYS-02 | Status timeline per complaint: every status change with date, actor role and comment. | M | PDF-03, PDF-07 |
| FR-SYS-03 | Audit trail: every create, update, status change, login, logout and file upload, with user, time, entity and details. | M | PDF-07, PDF-11 |
| FR-SYS-04 | Document management: upload, list and download attachments, with access checked per role. | M | PDF-03, PDF-07 |
| FR-SYS-05 | All data is stored persistently in SQLite. | M | PDF-19 |
| FR-SYS-06 | Server-side validation of every input, with clear Arabic error messages. | M | NFR-06 |
| FR-SYS-07 | Simulated email/SMS outbox, viewable by the manager, listing messages the system "would have sent". | S | PDF-26 |
| FR-SYS-08 | Seed script that creates realistic fictional data for every role and status. | M | PDF-25 |
| FR-SYS-09 | Status changes are only possible through the allowed transitions (see BUSINESS_RULES.md). | M | PDF-24 |

---

## 4. Non-functional requirements

| ID | Category | Requirement | Verification |
|---|---|---|---|
| NFR-01 | Language / RTL | The interface is Arabic first, with `dir="rtl"` and correct alignment, numbers and dates. | Visual review |
| NFR-02 | Usability | Every key task (submit, assign, request, decide) takes at most 3 screens from the dashboard. | Walkthrough |
| NFR-03 | Security | bcrypt passwords, httpOnly + SameSite cookies, role checks on the server, no secrets in the client, validated file types and sizes, files stored outside the public folder. | Test cases |
| NFR-04 | Privacy | Least-privilege data views: providers and departments do not see beneficiary contact details. | Test cases |
| NFR-05 | Responsiveness | Usable from 375 px (phone) to 1440 px (desktop). | Browser resize |
| NFR-06 | Validation | Every form validates on the server (zod); errors appear next to the field in Arabic. | Test cases |
| NFR-07 | Performance | Pages load in under 2 s on a laptop with the seed data (≈ 60 complaints). | Manual timing |
| NFR-08 | Reliability | Status change + history + audit + notifications are written in one database transaction. | Code review / test |
| NFR-09 | Portability | Runs on macOS (Apple Silicon) with free tools only and no paid APIs. | Setup test |
| NFR-10 | Maintainability | TypeScript, one module per domain area, a central transition table. | Code review |
| NFR-11 | Accessibility | Labels on every input, visible focus states, contrast of at least 4.5:1, keyboard operable. | Manual check |
| NFR-12 | Traceability | Every requirement maps to a screen, a module and a test case. | TRACEABILITY_MATRIX.md |
| NFR-13 | Branding | Original "Ensaf" identity. No official government logos, emblems or names; a footer states it is a training project. | Visual review |
