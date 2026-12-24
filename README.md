# Ensaf | إنصاف

An electronic complaints management system for a **fictional** regulatory authority. Beneficiaries submit complaints against service providers. A researcher studies each complaint, collects statements from internal departments and the provider, and refers it to a committee. The committee issues a final decision, and the platform follows its implementation until closure.

> Academic project. All names, companies and data are fictional. Not affiliated with any government entity. SMS and email are simulated (see below).

## Try it online

**Live demo:** https://ensaf-judges-24424.denmarkeast.cloudapp.azure.com/

Open it, choose a demo account from the login page (all fictional, listed in [DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md)) and follow one complaint through its whole life cycle: submission, screening, assignment, study, committee vote, decision, implementation and closure. The interface is available in Arabic and English. The judges area (`/judges`) needs an access code that is shared privately and is not part of this repository.

## Project Demo

[![Ensaf product film (70 s) - click to watch](docs/demo/preview.jpg)](https://github.com/alhanoufiyadh/Ensaf/releases/tag/v1.0-demo)

**Watch the product film (70 seconds, 8K):** https://github.com/alhanoufiyadh/Ensaf/releases/tag/v1.0-demo

The video is attached to the release `v1.0-demo` as `Ensaf.vd.mp4` (about 250 MB, original quality, not re-encoded). It is too large for the repository itself. It is encoded as HEVC at 7680x4320, so some browsers cannot play it inline: download it and open it with QuickTime, VLC or any modern player. This repository is private, so you must be signed in to GitHub with access to it.

## Quick start (macOS, Node 22)

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npx prisma migrate deploy
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Open `http://localhost:3000` in your browser (this address works only on the computer that runs the project; to try the platform without installing anything, use the live demo above). Every demo account uses the password `Ensaf@2026`. See [DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md) and the guided walkthroughs in [DEMO_SCENARIOS.md](DEMO_SCENARIOS.md).

To restore the demo data at any time, run `npm run db:reset` (it re-runs migrations and the seed).

## Refinement preview and operations

- For an existing local database, take a backup, run `npx prisma generate`, and apply the additive migration with `npx prisma migrate deploy`. This adds private beneficiary drafts, post-closure feedback and deadline reminder deduplication.
- Configure a scheduler to invoke `npm run reminders:run` against the intended database periodically. Reminders go only to the responsible role in the existing in-app notification center. The default lead time is two days; it does not change approved deadlines.
- Install the Chromium report renderer with `npx playwright install chromium`, or set `PLAYWRIGHT_BROWSERS_PATH` to the configured browser cache. PDF and Excel downloads are authorized for complaint managers. Existing CSV exports remain available.
- Set `TEST_WEBKIT=true` for WebKit visual checks after installing the engine with `npx playwright install webkit`.

## Roles

| Role | Home | Main job |
|---|---|---|
| Beneficiary | `/beneficiary` | Submit (4-step wizard), track the journey, add documents, read the decision |
| Complaint manager (admin) | `/admin` | Screen, assign (rule-based suggestion), send decisions for implementation, close; KPIs, workload, reports, users, audit |
| Researcher | `/researcher` | Priority queue, request statements, findings and recommendation, verify implementation |
| Department rep | `/department` | Answer information requests from researchers |
| Service provider rep | `/provider` | Answer requests, report implementation with evidence |
| Committee member | `/committee` | Review, return for more study, or issue the final decision |

## Sign-in methods
1. Email and password (5 failed attempts lock the account for 15 minutes).
2. Mobile number and one-time code. **Simulated:** no SMS is sent. With `DEMO_SHOW_OTP=true` the code appears on screen in a clearly marked box, and every message the system "would send" is listed at `/admin/outbox`.

## Tests

| Command | What it runs | Last verified result for this copy |
|---|---|---|
| `npm run typecheck` | TypeScript | no errors |
| `npm test` | Vitest unit and integration tests (on a copy of the DB) | 226 / 226 passing (26 files) |
| `npm run build` | Next.js production build | succeeds |
| `npx playwright install chromium` then `npm run test:e2e` | Browser tests (`tests/e2e`): full lifecycle, access control, screens, mobile | available; not re-run for this copy |

`npm run check:i18n` reports two known hard-coded Arabic strings in `src/app/judges/video/page.tsx`; that page is Arabic-only by design.

The E2E run builds into `.next-e2e` on port 3100, so it does not disturb a running dev server.

## Documentation

| Folder | Contents |
|---|---|
| `docs/deliverables/` | Markdown documents: SRS, use cases, UI design, architecture, database, testing, user manual, business rules and permissions, traceability, decisions and limitations, contribution log, demo guide. `generated/` holds parts generated from the code (data dictionary, ERDs, statuses, routes, test results) |
| `docs/planning/` | Planning-phase documents |
| `docs/testing/` | Testing notes |
| `docs/demo/` | Preview image for the project film |

The PDF versions, diagrams and screenshots of these documents are not included in this repository to keep it small. Regenerate the generated parts with `npx tsx scripts/gen-docs.ts`.

## Stack
Next.js 15 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS 4, Prisma 6 with SQLite, Zod, bcryptjs, Vitest, Playwright. All free and running locally; no paid APIs.

## Project layout
```
prisma/            schema, migrations, seed
src/app/           routes per role, print pages, file and CSV API routes
src/server/        auth, workflow engine, access scope, services, server actions
src/components/    UI kit, layout, complaint and form components
src/lib/           validation, transitions, formatting, CSV
tests/             unit, integration, e2e
scripts/           docs generation, checks and deployment helpers
```
