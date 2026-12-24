# Ensaf | إنصاف

An electronic complaints management system for a **fictional** regulatory authority. Beneficiaries submit complaints against service providers. A researcher studies each complaint, collects statements from internal departments and the provider, and refers it to a committee. The committee issues a final decision, and the platform follows its implementation until closure.

> Academic project. All names, companies and data are fictional. Not affiliated with any government entity. SMS and email are simulated (see below).

## Try it online

**Live demo:** https://ensaf-judges-24424.denmarkeast.cloudapp.azure.com/

Open it, choose a demo account from the login page (all fictional, listed in [DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md)) and follow one complaint through its whole life cycle: submission, screening, assignment, study, committee vote, decision, implementation and closure. The interface is available in Arabic and English. The judges area (`/judges`) needs an access code that is shared privately and is not part of this repository.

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

Open http://localhost:3000. Every demo account uses the password `Ensaf@2026`. See [DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md) and the guided walkthroughs in [DEMO_SCENARIOS.md](DEMO_SCENARIOS.md).

To restore the demo data at any time, run `npm run db:reset` (it re-runs migrations and the seed).

## Refinement preview and operations

- For an existing local database, take a backup, run `npx prisma generate`, and apply the additive migration with `npx prisma migrate deploy`. This adds private beneficiary drafts, post-closure feedback and deadline reminder deduplication.
- Run `npm run build` and then `sh scripts/evaluator-preview.sh 3429`. It provisions one fresh database, uploads directory, random access code and loopback server per evaluator. Never reuse an evaluator process or code between reviewers. The ordinary deployment configuration stays separate.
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

| Command | What it runs | Last result |
|---|---|---|
| `npm run typecheck` | TypeScript | no errors |
| `npm test` | Vitest unit and integration tests (on a copy of the DB) | 43 / 43 |
| `npx playwright install chromium` then `npm run test:e2e` | Production build plus browser tests: full lifecycle, access control, screens, mobile (on a copy of the DB) | 17 / 17 |

The E2E run builds into `.next-e2e` on port 3100, so it does not disturb a running dev server.

## Documentation

| Folder | Contents |
|---|---|
| `docs/pdf/` | Final deliverables as PDF (Arabic): SRS, use cases, UI design, architecture, database, testing, user manual, business rules and permissions, traceability, decisions and limitations, contribution log, demo guide |
| `docs/deliverables/` | Editable Markdown sources; `generated/` holds parts generated from the code (data dictionary, ERDs, statuses, routes, test results) |
| `docs/screenshots/` | Real screenshots captured by the tests (desktop, mobile, manual) |
| `docs/planning/` | Planning-phase documents |

Rebuild: `npx tsx scripts/gen-docs.ts`, then `node scripts/build-docs.mjs` (needs a prior `next build` for the font files).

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
scripts/           docs generation and PDF build
```
