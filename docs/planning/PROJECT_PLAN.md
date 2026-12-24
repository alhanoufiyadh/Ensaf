# Ensaf | إنصاف — Project Plan

Electronic complaints management system for a **fictional** regulatory authority («الهيئة»). Individual training project, analysed against the challenge PDF «تكليف مشروع تدريبي — تحليل وتصميم وتطوير نظام إلكتروني لإدارة شكاوى المستفيدين».

| Item | Value |
|---|---|
| Version | 0.1 — Phase 1 (analysis and planning), awaiting approval |
| Date | 2026-12-18 |
| Target | Working, demo-ready system + 8 deliverables, completed today |
| Companion files | REQUIREMENTS.md · BUSINESS_RULES.md · USER_ROLES.md · DATABASE_PLAN.md · SCREEN_LIST.md · TRACEABILITY_MATRIX.md · TASKS.md |

---

## 1. Reading of the source document

All three pages of the PDF were rendered and read visually, including the Arabic text.

| Page | Content | Readability |
|---|---|---|
| 1 | Title; §1 Background; §2 Objective; §3 Business need (5 paragraphs); §4 What is required of the student | Fully read. A few lines are clipped at the right margin in the PDF itself (see below). |
| 2 | Phases 1–5 (analysis, design, development, testing, user manual); §5 Final deliverables (8 items); §6 Duration: two weeks; §7 heading "Implementation controls" | Fully read |
| 3 | Implementation controls (6 bullets) and the evaluation note | Fully read |

**Lines that are cut off in the PDF** (the last word of an RTL line falls outside the page). In every case the missing word can be inferred with high confidence, and none of them changes a requirement:

| Location | Visible text | Inferred ending |
|---|---|---|
| p1 §1 line 2 | «وتعزيز الشفافية والحوكمة ف…» | «في اتخاذ القرارات» (continues on the next line) |
| p1 §2 line 2 | «…وتطوير وظائفه الأساسية، وانتها…» | «وانتهاءً باختبار النظام» |
| p1 §3 ¶4 line 1 | «…وإعداد نتائج الدراسة والتوصي…» | «والتوصيات» |
| p3 bullet 1 line 1 | «…يجب على الطالب حصر هذه الفجوا…» | «الفجوات» |

Note: the original path, inside Safari's temporary folder, could not be opened because macOS blocks access to it. An identical copy (same file name) in the **Downloads** folder was read instead.

## 2. Scope summary

**In scope (mandatory):** two login methods (email/password and mobile/OTP), role-based access for 6 roles, complaint submission with attachments and reference number, tracking and timeline, screening and assignment to teams/researchers, information requests to internal departments and to the provider with responses, investigation findings and recommendation, committee decision or return, notification of all parties, implementation report and verification, closure, in-app notifications, audit trail, dashboards, search/filter/sort, persistent SQLite storage, validation with Arabic messages, fictional seed data.

**Simulated (allowed by PDF p3, documented):** SMS delivery of OTP codes, email/SMS copies of notifications (written to an outbox table and page, not sent).

**Out of scope:** listed in BUSINESS_RULES.md §4.

## 3. Recommended technology stack

The suggested stack is kept, with exact versions pinned to reduce risk on a one-day deadline.

| Layer | Choice | Why |
|---|---|---|
| Runtime | **Node.js 22 LTS** | Free; required by Next.js. **Not installed yet on this Mac** (see Risk R-01). |
| Framework | **Next.js 15 (App Router) + TypeScript** | One project holds both the UI and the backend (Server Actions and Route Handlers), so there is no separate API server to build or explain. |
| Styling | **Tailwind CSS** with logical properties (`ms-`, `pe-`, `start-`) | RTL works without a plugin; fast to build consistent layouts. |
| Font | **IBM Plex Sans Arabic** via `next/font` | Free, modern, readable Arabic. Self-hosted at build time. |
| Database | **SQLite** (a single file) | Zero setup, real persistence, easy to hand in and to reset. |
| ORM | **Prisma 6.x** (pinned, not 7) | Typed queries, schema file that maps directly to the ERD, migrations and seeding. Version 6 avoids the setup changes introduced in 7. |
| Validation | **zod** | One schema validates each form on the server and produces the Arabic messages. |
| Passwords | **bcryptjs** | Pure JavaScript; no native build tools needed (the Mac has no Xcode tools). |
| Sessions | Own DB-backed sessions (≈ 60 lines) | Easier to explain and defend than an auth library. Supports the OTP flow directly. |
| Charts | Plain SVG/CSS bars | Dashboards need only a few simple charts; no chart library needed. |
| Automated tests | **Vitest** | Unit tests for the transition table and permission rules. |
| Manual / E2E tests | Browser walkthrough of the E2E scenarios, with screenshots | Screenshots are reused in the user manual and the test results. |
| Docs | Markdown + Mermaid diagrams, compiled into Word/PDF at the end | Diagrams are kept as text and stay in sync with the code. |

**Considered and not chosen:** NextAuth/Auth.js (more configuration than an OTP + password flow needs); a separate Express API + React SPA (two projects to run and explain); PostgreSQL (needs a server installed); Supabase/Firebase (external accounts, simulating data the PDF allows us to host locally).

## 4. Architecture (summary for DEL-04)

```mermaid
flowchart TB
  subgraph Browser
    UI["Arabic RTL pages<br/>(React Server + Client Components)"]
  end
  subgraph "Next.js application (one Node.js process)"
    MW["Session check + role guard"]
    ACT["Server Actions / Route Handlers<br/>(forms, file download)"]
    SVC["Domain services<br/>auth · complaints · workflow · requests ·<br/>investigation · decisions · implementation ·<br/>notifications · audit · admin"]
    WF["Transition table<br/>(single source of truth for statuses)"]
    SIM["Messaging adapter<br/>(SimulatedSms / SimulatedEmail)"]
  end
  DB[("SQLite<br/>via Prisma")]
  FS[["storage/uploads<br/>(private files)"]]
  UI --> MW --> ACT --> SVC
  SVC --> WF
  SVC --> DB
  SVC --> FS
  SVC --> SIM --> DB
```

Planned folder layout:

```
ensaf/
  prisma/schema.prisma, seed.ts, ensaf.db
  storage/uploads/                 # private, not served directly
  src/app/(public)/                # landing, login, otp, register
  src/app/(app)/beneficiary|admin|researcher|department|provider|committee/
  src/app/(app)/notifications, profile
  src/app/api/files/[id]/route.ts  # access-checked download
  src/server/auth/                 # session, password, otp, guards
  src/server/services/             # one file per domain area
  src/server/workflow/transitions.ts
  src/components/                  # StatusBadge, Timeline, DataTable, FileUploader…
  tests/                           # Vitest
  docs/                            # final deliverables
```

The **messaging adapter** is the documented integration point. Replacing `SimulatedSms` with a real SMS gateway would not change any other module.

## 5. Risks and dependencies

| ID | Risk / dependency | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R-01 | **Node.js is not installed** on this Mac (also no Homebrew). | Certain | Blocks all coding | Install the free Node.js 22 LTS macOS installer from nodejs.org (needs your Mac password, about 5 min). Must happen before Phase 2. |
| R-02 | **git / Xcode Command Line Tools are not installed.** Checking for git opened Apple's install prompt. | Certain | No version history | Optional: accept the prompt (about 10 min download) **or** cancel it and keep timestamped zip backups. The plan does not depend on git or native builds (bcryptjs is pure JS). |
| R-03 | One-day deadline vs. a large scope | High | Unfinished features | Build in vertical slices along the lifecycle; "Could" items only at the end; feature freeze before testing (TASKS.md). |
| R-04 | Prisma or Next.js version changes | Medium | Setup errors | Pin exact versions; use Prisma 6. |
| R-05 | RTL layout bugs (icons, tables, arrows) | Medium | Unprofessional look | Logical Tailwind classes only; test every screen in RTL at phone and desktop widths. |
| R-06 | Font download fails during build (no internet) | Low | Fallback font | Fallback to the system Arabic font stack. |
| R-07 | Docs drift from the built system (violates PDF-27) | Medium | Lower evaluation | Write the final docs **after** the code freeze; final consistency check against the traceability matrix. |
| R-08 | Test results recorded without being run | — | Integrity issue | Results are recorded only from real runs (Vitest output and manual runs with screenshots). Defects found are logged with their fix and re-test. |
| R-09 | Personal contribution statement (PDF-29) | Certain | Required by the PDF | You write `CONTRIBUTION.md`. It should honestly state which parts you did and that an AI assistant was used, and for what. You should be able to explain every design decision in the discussion. |
| R-10 | Demo data gets messy during rehearsal | Medium | Confusing demo | `npm run db:reset` restores the seed state in seconds. |
| R-11 | Branding looks like an official government site | Low | Violates design constraint | Original text logo, no emblem, footer «مشروع تدريبي — جهة افتراضية», fictional company names. |

## 6. Implementation plan for today

Estimated hands-on time: about 13 hours. The order follows the complaint lifecycle, so the system can be demonstrated end-to-end as early as possible.

| Phase | Work | Est. | Done when |
|---|---|---|---|
| 0 | Install Node.js; scaffold project; Prisma schema; seed skeleton | 0:45 | `npm run dev` shows the landing page; `db:reset` works |
| 1 | Auth (password, OTP, sessions, guards), app shell, RTL theme, shared components | 1:30 | Every demo user can log in both ways and sees their own menu |
| 2 | Beneficiary: register, submit with files, reference number, my complaints, details, timeline | 1:30 | E2E-04 runs up to screening |
| 3 | Manager: complaints table (search/filter/sort), screening, reject, assign/reassign | 1:15 | Complaint reaches ASSIGNED |
| 4 | Researcher workspace, information requests, department and provider responses, notes, findings | 2:00 | Complaint reaches COMMITTEE_REVIEW with answered requests |
| 5 | Committee decision / return; send for implementation; provider report; verification; closure | 1:30 | E2E-01, 02, 03, 05 pass manually |
| 6 | Notifications center, outbox, audit log, dashboards, users & reference data screens, full seed | 1:15 | Every screen has realistic data |
| — | **Feature freeze** | | |
| 7 | Vitest tests; run all test cases; log defects, fix, re-test | 1:15 | Results table filled with real outcomes |
| 8 | Deliverables: SRS, use cases, wireframes, architecture & DFD, ERD, test document, user manual with screenshots, README | 2:30 | All 8 deliverables in `docs/` and consistent with the code |

If time runs short, cut in this order: S-31 print view → FR-BEN-07 withdrawal → S-17 reference-data editing (keep seed data) → dashboard charts (keep the numbers). The mandatory requirements are not cut.

## 7. Deliverable format (proposal)

All deliverables go in `docs/` as Markdown with Mermaid diagrams, then are exported to one Word or PDF file each. Wireframes are low-fidelity grayscale layouts made **before** the UI is built (DEL-03). The user manual uses real screenshots captured from the running system (DEL-08).
