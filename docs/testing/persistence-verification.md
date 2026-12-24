# Data persistence verification (public deployment)

Tested practically on 2026-12-19 against the public deployment, with clearly labelled fictional data. Nothing was deleted, reset or reseeded. Backups taken first: `backups/ensaf-pre-yuki-*.db`, `backups/ensaf-pre-persistence-*.db` and `backups/ensaf-post-lifecycle-*.db` (git-ignored).

## Which database the public server uses
`DATABASE_URL=file:./ensaf.db` (`prisma/ensaf.db`). While the public server was running, `lsof` showed that exact file open by the server process. Seeding and resetting exist only as manual npm scripts (`db:seed`, `db:reset`, `seed`); `start` is `next start` and no runtime code calls them.

## What was run
- `tests/persistence/public-lifecycle.spec.ts`: a new visitor registers through the public site, submits a complaint with an attachment, and the case goes through screening, assignment, provider and legal responses, a beneficiary response, the study, three committee members' declarations and votes, the decision, implementation, verification and closure. After each step the database file is read directly.
- The public server was then stopped and started again (same files, no rebuild).
- `tests/persistence/public-after-restart.spec.ts`: fresh browser contexts (no earlier cookies), one with phone emulation, check the same records.

## Results
| Check | Result |
|---|---|
| New account stored in the real database | Yes: user 120, exactly one new row |
| Unique reference number | `ENS-2026-000037`, one complaint with that reference |
| Still there after refresh, logout and a new login | Yes |
| Seen from a separate browser and a phone-sized session | Yes |
| Manager sees the new complaint and its decision | Yes |
| Statuses, attachments, responses, votes, decision persisted | Yes: 3 attachments, 3 declarations, 3 votes, 3 responses, 14 status rows, decision `DEC-2026-0016`, verified implementation report |
| Row counts before and after a server restart | Identical: 32 users, 37 complaints, 818 audit rows, 4 votes, 71 attachments, 16 decisions |
| Demo sign-in and role switching do not reset data | Counts unchanged; only login/switch audit rows were added |
| Another beneficiary, an unrelated researcher and another provider cannot open the case or its file | Yes (403/404) |

## Limitations
- The "separate device" check used another browser context and phone emulation on the same computer, not a physically different device.
- The test ran against the temporary public tunnel; the tunnel address changes if it is restarted.

## Records added by testing (kept; nothing removed)
- User 119 `yuki.tanaka@example.test`: the fictional Japanese visitor demo account.
- User 120 `persist-visitor-1797639139530@example.test`: fictional visitor "زائر اختبار الحفظ (بيانات وهمية)".
- Complaint 148 `ENS-2026-000037`, subject starting "[اختبار حفظ البيانات - بيانات وهمية]", closed, with its attachments, requests and responses, three declarations and votes, decision `DEC-2026-0016` and implementation report. It is kept as a demonstration case; its sign-in is the second user's address with the test password in `tests/persistence/state.json` (git-ignored if you prefer: the file is not committed).
- Related notifications, simulated messages, sessions and audit rows (818 audit rows now, up from 773 before the test).
