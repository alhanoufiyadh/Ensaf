# PROJECT_STATUS — Ensaf | إنصاف

_Last updated: 2026-12-18. Read this first to resume the work._

## Evaluator tour

Optional `/evaluation` tour via `DEMO_EVALUATION=true`. Four linked views use a curated fictional snapshot from the standard seed. The tour is bilingual, respects the existing theme preference, uses no credentials, and performs no database reads or writes. The authenticated workflow is available separately.


## What this is
An electronic complaints management system for a **fictional** authority, built for an individual MIS technical challenge. The requirements source is the challenge PDF (3 Arabic pages). Planning documents are in `docs/planning/`.

## How to run
```bash
npm install
npx prisma migrate deploy  # creates prisma/ensaf.db
npm run db:seed            # 29 users, 36 complaints, all passwords Ensaf@2026
npm run dev                # http://localhost:3000
```
- Demo accounts are listed on the login page under "حسابات العرض التجريبي". `DEMO_SHOW_OTP=true` shows the OTP on screen.
- `npx tsx scripts/smoke.ts`: logs in as one user per role (session created directly in the DB) and fetches every page. **Last run: 79/79 OK.**

## Checkpoints
| Checkpoint | Status |
|---|---|
| A: Foundation (schema, seed, auth, design system, preview) | Done |
| B: Full lifecycle for all 6 roles | Done. Automated end to end by TC-E2E-01 (submission to closure across all roles). |
| C: Differentiators | Done (all 10) |
| D: Testing | Done. Vitest 63/63; Playwright 26/26 on a production build (after the bilingual pass); smoke 79/79; defect log D-01..D-11 in `docs/deliverables/06-testing.md`. |
| E: Documentation and PDFs | Done. 12 Arabic PDFs in `docs/pdf/`, sources in `docs/deliverables/`, README, final review in `docs/FINAL_REVIEW.md`. |

## Enhancements (approved: all 10)
1. 4-step wizard with review step: done (`components/complaint/ComplaintWizard.tsx`)
2. Visual journey: done (`components/complaint/Journey.tsx`)
3. KPI dashboard from the DB with definitions: done (`/admin`, definitions are in the page and in `server/services/analytics.ts`)
4. Rule-based assignment recommendation: done (`server/services/recommend.ts`, shown in the admin assign form; `followedRecommendation` is stored)
5. Decision support panel: done (`components/complaint/Panels.tsx`), on admin, researcher and committee views
6. Researcher priority ordering: done (`server/services/priority.ts`, `/researcher`)
7. Reports: done. CSV for complaints and providers (`/api/reports/*.csv`, with BOM and formula-injection guard), printable complaint summary (`/print/complaints/[id]`), printable decision (`/print/decisions/[id]`)
8. Deeper audit: done. Old/new values, reason, IP; `/admin/audit` has a diff viewer; downloads and exports are audited
9. `/design-system` page: done
10. Playwright tests with screenshots and Arabic PDFs: done (`tests/e2e/`, `docs/screenshots/`, `docs/pdf/`)

## Public and beneficiary interface
- The public home focuses on submission, tracking, and six interactive covered sectors. Operational statistics remain in staff dashboards.
- Sector links preselect the provider sector through beneficiary sign-in or registration. The beneficiary can change or clear the filter.
- Beneficiaries see four progress groups and can expand their public history. Staff retain the detailed lifecycle, including screening, committee review, and audit.
- The application and print views share the new SVG mark. The documentation build uses the corresponding print mark.

## Local refinement
- The public layout uses scroll-aware navigation, a single-open FAQ, in-place orbital sectors and an accessibility menu. Production hides the component showcase.
- Sign-in pages share a 75/25 desktop layout. Beneficiary progress stays at four stages.
- The complaint wizard includes a private text draft, bilingual rule-based suggestions and a same-account similarity warning. Closed complaints can receive one satisfaction response.
- The executive dashboard shows measured insights and exports XLSX and PDF alongside CSV. Deadline reminders require a scheduler.
- The evaluator gate uses a separate access code. The interactive workflow and reset require a freshly provisioned evaluator database and uploads directory.

## Bilingual and accessibility pass (21-item manual review)
- Every interface string follows the chosen language (`ensaf_locale` cookie), and `<html dir>` follows it on every page. Use `t(ar, en)` / `labels(locale)` / `refName(row, locale)` in the UI, and `bi(ar, en)` for server messages, errors, stored notifications and system history (decoded by `localize`).
- Dates, times and numbers go through `src/lib/format.ts` (`Intl`). Tables use `fmtDateCompact`.
- Reference data has English names (`nameEn`, `descriptionEn`; editable in `/admin/settings`). User-entered text is shown as entered with `dir="auto"`.
- `npm run check:i18n` (`scripts/check-i18n.mjs`) flags single-language strings in JSX, attributes and messages. Exceptions are marked with `i18n-ignore`.
- Validation reports "required" before format, with `aria-invalid`/`aria-describedby`, and focuses the first invalid field.
- Intentionally Arabic only: simulated SMS/email copies, Excel/PDF/print documents, the design-system page.
- `npm run test:e2e` now seeds its own database (`scripts/e2e-prepare.ts`), so fixed IDs in the tests stay valid.

## Key architecture (details in the code comments)
- Next.js 15 App Router, Server Actions, Prisma + SQLite, Tailwind v4, zod.
- Lifecycle: one transition table (`server/workflow/transitions.ts`) and engine (`engine.ts`). The status update, history and audit are written in one transaction, using an optimistic `updateMany where status=from`.
- Object-level access: `server/access.ts` (`complaintScope`, `canDownloadAttachment`). Files are stored under `storage/uploads` and served only through `/api/files/[id]`.
- Forms submit through `startTransition` (`components/ui/Form.tsx` `submitWith`), so React 19 does not clear fields after a validation error.
- Simulated integrations: SMS/email go to the `SimulatedMessage` table (viewable at `/admin/outbox`); OTP is shown on screen in demo mode.

## Concurrent-edit incident (resolved)
A second agent briefly edited this folder (commit `d5ff2ea`). Both versions were compared and merged. The redundant sources are archived in `_archive/2026-12-18-concurrent-edits/` (see its README). A full git bundle backup is in `backups/` (gitignored).

## Testing and docs tooling
- `npm test` (Vitest, on a copy of the DB in `tests/.tmp`), `npm run test:e2e` (Playwright: builds into `.next-e2e`, serves on port 3100, uses a DB copy; does not touch the dev DB or dev server).
- `npx tsx scripts/gen-docs.ts` regenerates `docs/deliverables/generated/` (data dictionary, ERDs, statuses, transitions, routes, test results) from the code and the JSON results.
- `node scripts/build-docs.mjs [filter]` builds Markdown → HTML (`docs/assets/`) → PDF (`docs/pdf/`). It needs a prior `next build` for the font files.

## Known limitations (full list: `docs/deliverables/10-decisions-limitations.md`)
- FR-BEN-07 (beneficiary withdraws a complaint, priority "may") is **not implemented**; documented in the SRS, RTM and limitations.
- SMS/email and OTP delivery are simulated. No national SSO integration.
- Automated browser tests cover Chromium only. OTP expiry is not tested automatically. No screen-reader or load testing.
- The contribution log (`11-contribution-log`) is a template for the student to fill in; nothing was written on the student's behalf.
