# Final review — judge's perspective

_Reviewed 2026-12-18 against the challenge PDF (pages 1–3). Every "verified" below comes from a recorded run in `docs/testing/` or from a visual check of a real screenshot._

## 1. Coverage of the challenge

| Challenge requirement | Status | Evidence |
|---|---|---|
| Citizens, residents and visitors submit complaints | Met | 3 ID types; wizard; TC-E2E-01 |
| More than one login method | Met | Password, plus mobile + OTP (simulated); TC-SEC-05/07/08/09 |
| Register, track, attach | Met | Wizard, journey, add documents; E2E-01 |
| Distribute to teams and researchers | Met, exceeded | Rule-based recommendation with its formula shown; workload page |
| Statements from internal departments and the provider | Met | Department and provider portals; automatic status T7/T8 |
| Document actions, correspondence, documents | Met, exceeded | Status history, append-only audit with old/new values, audited downloads |
| Findings to committee, final decision, notify parties | Met | E2E-01 steps 7–8, 4+ notifications checked |
| Follow implementation to closure | Met, exceeded | Mandatory evidence, researcher verification, rejection path, overdue tracking |
| Deliverables 1–8 | Met | `docs/pdf/01`–`07`; working system (README) |
| DFDs, permission mechanism, defect log with re-tests | Met | DEL-04 §3–5; doc 08; DEL-07 §4 |
| Fictional data; simulated services documented | Met | Seed; SRS §6; architecture §8; on-screen OTP notice |
| Personal contribution per phase | **Student's action needed** | `11-contribution-log` is an empty template plus an AI-tool disclosure |

## 2. Strengths a judge will notice
1. **A real end-to-end proof.** One automated test drives 6 roles through 12 steps in the browser on a production build, and checks the database after each step.
2. **Security beyond role checks.** Object-level scoping means another provider's request returns 404 (TC-SEC-04), the beneficiary never sees internal replies (asserted in E2E-01), and attachments are checked by context.
3. **Integrity.** One transition table; transactional writes; concurrent double-processing blocked (INT-05); rollback tested (INT-04).
4. **Consistency between docs and code.** The ERDs, data dictionary, status and transition tables, routes and test results are generated from the code and the result files.
5. **Honesty.** Untested and unbuilt items are listed explicitly: FR-BEN-07, OTP expiry, Safari/Firefox, screen reader.
6. **Explainable analytics.** Every recommendation and priority shows its rule, and nothing is labelled "AI".

## 3. Risks and weak points (and how to answer them)

| Risk | Severity | Answer or action |
|---|---|---|
| Contribution log is empty | **High**: it is an explicit requirement | Fill in `docs/deliverables/11-contribution-log.md` in your own words, then rebuild: `node scripts/build-docs.mjs 11` |
| Built with an AI assistant | Medium | The disclosure is in the log. Be ready to explain the lifecycle, access scope and one test in your own words |
| FR-BEN-07 (withdrawal) not built | Low ("may" priority) | Documented. Workaround: the admin rejects at screening with a reason |
| SQLite and local files | Low for a demo | Prisma switches to PostgreSQL by changing the provider (TD-02) |
| Fonts download from Google at first build | Low | Run `npm run build` once while online before the demo |
| Chromium-only automation | Low | Mention it; a manual check in Safari before the demo is advisable |

## 4. Before you present (15 minutes)
1. `npm run db:reset`, then `npm run dev`, then open http://localhost:3000.
2. Rehearse Scenario 1 from `docs/pdf/12-demo-guide.pdf` once.
3. Fill in the contribution log and rebuild its PDF.
4. Optionally open the site in Safari once to confirm it renders.

## 5. Verification record (this build)

| Check | Result | Source |
|---|---|---|
| TypeScript | No errors | `npx tsc --noEmit` |
| Unit and integration | 43 / 43 | `docs/testing/unit-results.json` |
| Browser E2E (production build) | 17 / 17, 0 flaky | `docs/testing/e2e-results.json` |
| Every page for every role | 79 / 79 | `docs/testing/smoke-results.txt` |
| PDFs | 12 built, spot-checked visually | `docs/pdf/` |
