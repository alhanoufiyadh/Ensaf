# Ensaf | إنصاف — Tasks

Tick an item only when it is done **and checked**. "Checked" means a typecheck, the smoke script, or an inspection in the browser. Each item says which, if the check is partial.
The original phase-by-phase checklist is in git history (`git log -- docs/planning/TASKS.md`).

## Checkpoint A — Foundation ✅
- [x] Next.js 15 + TS + Tailwind v4, RTL root layout, IBM Plex Sans Arabic, design tokens
- [x] Prisma schema (21 models), migration, seed (29 users, 36 stories, 68 files)
- [x] Sessions in the DB, lockout, OTP (simulated SMS), registration with ID-type validation
- [x] Guards: `requireRole`, `actionUser`, object-level `complaintScope`, 403/404 pages, middleware
- [x] App shell: per-role nav, bell, user menu, mobile drawer (fixed the sidebar trapped by backdrop-blur)
- [x] Landing page with live DB stats; `/notifications`, `/profile`, `/design-system`
- [x] Access-checked file download `/api/files/[id]` (downloads are audited)
- [x] Consolidated duplicate auth/landing routes after the concurrent-edit incident (archive + bundle backup)

## Checkpoint B — Lifecycle for all roles ✅
- [x] Workflow actions T1–T17 + T5 reassign, all in transactions with history, audit and notifications
- [x] Beneficiary: home, 4-step wizard, my complaints, detail with journey, add documents, confirmation page
- [x] Admin: dashboard, complaints (work-queue tabs, filters, sort, pagination), management view (screen, reject, assign/reassign with recommendation, send for implementation, close)
- [x] Researcher: priority workspace, list, study page (start, info requests, cancel, notes, findings draft/submit, verify/reject implementation)
- [x] Department rep: inbox, request with complaint summary (no contact data), respond with files
- [x] Provider rep: home, requests, respond, decisions, implementation report with mandatory evidence
- [x] Committee: queue, review (report, responses, decision support), issue decision / return with reason, decisions archive
- [x] Admin: users (create/edit, role-specific links, specializations, deactivate → sessions revoked), reference data, audit viewer, simulated outbox
- [x] Browser-verified: password login, OTP login, wizard submission (ENS-2026-000037), assignment
- [x] Full multi-role walk-through of one new complaint to CLOSED (Playwright TC-E2E-01)

## Checkpoint C — Differentiators ✅
- [x] KPI dashboard with period filter and documented definitions
- [x] Rule-based assignment recommendation (shown with its formula; `followedRecommendation` stored)
- [x] Decision support panel (provider/category pattern, beneficiary history, similar decisions)
- [x] Researcher priority ordering with visible rules
- [x] Workload page; reports page with provider performance; CSV exports (BOM, formula-injection guard)
- [x] Printable complaint summary and committee decision
- [x] KPI definitions doc (`docs/deliverables/08-business-rules-permissions.md` §9)

## Checkpoint D — Testing ✅
- [x] Vitest: transition table, engine (transaction, rollback, concurrency), access scope, attachments, CSV, validation, Arabic day counts (43/43)
- [x] Playwright on a production build: full lifecycle, access TC-SEC-01..09 (incl. full OTP login, lockout, deactivated account), ~30 screens, mobile (17/17)
- [x] Visual review of desktop and mobile captures; fixes D-01..D-04 this round; defect log D-01..D-11 with re-tests
- [x] `next build` passes (part of every E2E run); data persists in the SQLite file across server restarts

## Checkpoint E — Documentation ✅
- [x] DEL-01 SRS, DEL-02 use cases, DEL-03 UI design, DEL-04 architecture (incl. DFD 0/1), DEL-05 database (domain ERDs, generated dictionary), DEL-07 testing, DEL-08 user manual (real screenshots)
- [x] Business rules + permission matrix + KPI definitions, RTM, decisions + limitations, contribution log template, demo guide
- [x] README, DEMO_ACCOUNTS.md, DEMO_SCENARIOS.md
- [x] 12 PDFs via Playwright Chromium + editable Markdown sources; visually spot-checked
- [x] Final judge-style review (`docs/FINAL_REVIEW.md`)

## Bilingual and accessibility pass ✅
- [x] 21 review items: i18n of validation, roles, 404, beneficiary/staff pages, wizard and reference data; required-first validation; ID field gated by ID type; unified sign-in copy; error ARIA and focus; 1024/390px layout; AA contrast; aside/alert/aria-current fixes
- [x] `npm run check:i18n` (0 findings); all six roles scanned in both languages in the browser

## Open (documented, not built)
- [ ] FR-BEN-07 beneficiary withdrawal (T18), priority "may"
