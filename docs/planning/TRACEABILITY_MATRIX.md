# Ensaf | إنصاف — Requirements Traceability Matrix

Two levels of traceability:
1. **PDF → Ensaf requirements → deliverable** (proves nothing in the challenge was skipped).
2. **Functional requirement → screen → code module → test case** (proves each feature is built and tested).

Test case IDs are **planned** here. Their results will be recorded only after they are actually run in Phase 4. The "Status" column stays *Planned* until then.

Module names refer to the planned code layout (see PROJECT_PLAN.md §4): `auth`, `complaints`, `workflow`, `requests`, `investigation`, `decisions`, `implementation`, `files`, `notifications`, `audit`, `admin`.

## 1. PDF requirements → coverage

| PDF ID | Summary | Covered by | Deliverable |
|---|---|---|---|
| PDF-01 | Citizens, residents, visitors submit complaints against providers | FR-AUTH-01, FR-BEN-01, BR identity types | DEL-06 |
| PDF-02 | More than one login / identity method | FR-AUTH-02, FR-AUTH-03, FR-AUTH-04, BR-AUTH-01/02 | DEL-06, DEL-04 |
| PDF-03 | Register, track, attach documents | FR-BEN-01…05, FR-BEN-08, FR-SYS-02, FR-SYS-04 | DEL-06 |
| PDF-04 | Manage and distribute to teams | FR-ADM-01…03, FR-ADM-07 | DEL-06 |
| PDF-05 | Request clarifications from internal departments | FR-RES-04/05, FR-DEP-01…03 | DEL-06 |
| PDF-06 | Researcher requests statements from the provider | FR-RES-04/05, FR-SP-01/02 | DEL-06 |
| PDF-07 | Document actions, correspondence, documents | FR-RES-05/07, FR-SYS-02/03/04, FR-ADM-04/10 | DEL-06 |
| PDF-08 | Findings + recommendations to committee; final decision | FR-RES-08/09, FR-COM-01…04 | DEL-06 |
| PDF-09 | Notify all parties of decisions | FR-FUP-01, FR-BEN-06, FR-SYS-01/07 | DEL-06 |
| PDF-10 | Follow up implementation until closure | FR-ADM-08/09, FR-SP-03/04, FR-RES-10, FR-FUP-02…04 | DEL-06 |
| PDF-11 | Access, efficiency, transparency, governance | FR-ADM-05, FR-SYS-03, NFR-02, NFR-12 | DEL-01 |
| PDF-12 | SRS with FR and NFR | REQUIREMENTS.md → SRS | DEL-01 |
| PDF-13 | Use case diagrams, descriptions, scenarios | Phase 5 use case document (from USER_ROLES + transitions) | DEL-02 |
| PDF-14 | Screens with explanation of each | SCREEN_LIST.md → wireframes | DEL-03 |
| PDF-15 | Architecture, components, relationships | PROJECT_PLAN §4 → architecture document | DEL-04 |
| PDF-16 | Database design + ERD | DATABASE_PLAN.md | DEL-05 |
| PDF-17 | Data/process flow diagrams | Workflow state diagram (BUSINESS_RULES §1.4) + DFD level 0/1 + activity diagrams in DEL-04 | DEL-04 |
| PDF-18 | User and permission management mechanism | USER_ROLES.md §2–3, FR-AUTH-07, FR-ADM-06 | DEL-04 |
| PDF-19 | Working, runnable system | All M requirements | DEL-06 |
| PDF-20 | Tests, cases, results, defects, re-tests | Test document + defect log | DEL-07 |
| PDF-21 | User manual with real screenshots | Manual built from screenshots of S-01…S-30 | DEL-08 |
| PDF-22 | Outputs linked and consistent | This matrix | All |
| PDF-23 | Two-week duration | One-day plan (PROJECT_PLAN §6) | — |
| PDF-24 | Gaps documented, assumptions stated | REQUIREMENTS §1.5, BUSINESS_RULES §3 | DEL-01 |
| PDF-25 | Fictional data allowed | FR-SYS-08, DATABASE_PLAN §4 | DEL-06 |
| PDF-26 | Simulated external services, documented | BR-AUTH-02, BR-NOT-02, FR-SYS-07 | DEL-04 |
| PDF-27 | Docs match the built system | Final consistency review (TASKS Phase 6) | All |
| PDF-28 | Demo-ready; technologies stated | README + architecture doc "Technology" section | DEL-04, DEL-06 |
| PDF-29 | State personal contribution | `CONTRIBUTION.md` (to be written by the student) | Extra |
| PDF-30 | Demo and discussion | Demo script + design decision log | Extra |

## 2. Functional requirements → screen → module → test

| Req | Screen(s) | Module | Test case(s) | Status |
|---|---|---|---|---|
| FR-AUTH-01 | S-04 | auth | TC-AUTH-01, TC-AUTH-02 (invalid ID / duplicate email) | Planned |
| FR-AUTH-02 | S-02 | auth | TC-AUTH-03, TC-AUTH-04 (wrong password) | Planned |
| FR-AUTH-03 | S-03 | auth | TC-AUTH-05 | Planned |
| FR-AUTH-04 | S-03 | auth | TC-AUTH-06 (expired), TC-AUTH-07 (3 wrong codes) | Planned |
| FR-AUTH-05 | S-04, S-06 | auth | TC-AUTH-08 (weak password) | Planned |
| FR-AUTH-06 | all | auth | TC-AUTH-09 (logout invalidates session) | Planned |
| FR-AUTH-07 | all | auth | TC-SEC-01 (beneficiary opens /admin), TC-SEC-02 (researcher opens unassigned case) | Planned |
| FR-AUTH-08 | S-02 | auth | TC-AUTH-10 | Planned |
| FR-AUTH-09 | S-02, S-15 | auth, admin | TC-AUTH-11 | Planned |
| FR-AUTH-10 | S-06 | auth | TC-AUTH-12 | Planned |
| FR-BEN-01 | S-08 | complaints, files | TC-BEN-01, TC-BEN-02 (validation), TC-FILE-01 (bad type), TC-FILE-02 (> 5 MB) | Planned |
| FR-BEN-02 | S-09 | complaints | TC-BEN-03 (unique reference format) | Planned |
| FR-BEN-03 | S-07, S-10 | complaints | TC-BEN-04 | Planned |
| FR-BEN-04 | S-11 | complaints | TC-BEN-05, TC-SEC-03 (other beneficiary's complaint → 403/404) | Planned |
| FR-BEN-05 | S-11 | files | TC-BEN-06, TC-BEN-07 (closed complaint blocked) | Planned |
| FR-BEN-06 | S-05 | notifications | TC-NOT-01 | Planned |
| FR-BEN-07 *(C)* | S-11 | workflow | TC-BEN-08 | Planned |
| FR-BEN-08 | S-10 | complaints | TC-BEN-09 | Planned |
| FR-ADM-01 | S-13 | complaints | TC-ADM-01 (search), TC-ADM-02 (filter), TC-ADM-03 (sort) | Planned |
| FR-ADM-02 | S-14 | workflow | TC-WF-01 (T2), TC-WF-02 (T3 needs reason) | Planned |
| FR-ADM-03 | S-14 | workflow | TC-WF-03 (T4), TC-WF-04 (researcher not in team rejected), TC-WF-05 (T5 reassign) | Planned |
| FR-ADM-04 | S-14 | complaints | TC-ADM-04 | Planned |
| FR-ADM-05 | S-12 | admin | TC-ADM-05 (counts match DB) | Planned |
| FR-ADM-06 | S-15, S-16 | admin | TC-ADM-06, TC-ADM-07 (duplicate email) | Planned |
| FR-ADM-07 | S-17 | admin | TC-ADM-08 | Planned |
| FR-ADM-08 | S-14 | workflow | TC-WF-12 (T12), TC-WF-13 (T13) | Planned |
| FR-ADM-09 | S-14 | workflow | TC-WF-17 (T17) | Planned |
| FR-ADM-10 | S-18 | audit | TC-AUD-01 | Planned |
| FR-RES-01 | S-20 | complaints | TC-RES-01 | Planned |
| FR-RES-02 | S-21 | workflow | TC-WF-06 (T6) | Planned |
| FR-RES-03 | S-21 | files | TC-FILE-03 (download allowed), TC-SEC-04 (download blocked for other role) | Planned |
| FR-RES-04 | S-21 | requests | TC-REQ-01 (to department), TC-REQ-02 (to provider), TC-WF-07 (auto T7) | Planned |
| FR-RES-05 | S-21 | requests | TC-REQ-03 | Planned |
| FR-RES-06 | S-21 | requests | TC-REQ-04, TC-WF-08 (auto T8 after cancel) | Planned |
| FR-RES-07 | S-21 | investigation | TC-RES-02 (note hidden from beneficiary) | Planned |
| FR-RES-08 | S-21 | investigation | TC-RES-03 | Planned |
| FR-RES-09 | S-21 | workflow | TC-WF-09 (T9), TC-WF-10 (blocked with open request) | Planned |
| FR-RES-10 | S-21 | implementation | TC-WF-15 (T15), TC-WF-16 (T16) | Planned |
| FR-DEP-01 | S-22 | requests | TC-DEP-01 | Planned |
| FR-DEP-02 | S-23 | requests | TC-SEC-05 (no beneficiary contact data) | Planned |
| FR-DEP-03 | S-23 | requests, files | TC-DEP-02, TC-WF-08 (auto T8) | Planned |
| FR-SP-01 | S-24 | requests | TC-SP-01 | Planned |
| FR-SP-02 | S-25 | requests | TC-SP-02 | Planned |
| FR-SP-03 | S-24, S-26 | implementation | TC-SP-03 | Planned |
| FR-SP-04 | S-27 | implementation | TC-WF-14 (T14) | Planned |
| FR-SP-05 | S-24…S-27 | auth | TC-SEC-06 (other provider's request → 403) | Planned |
| FR-COM-01 | S-28 | decisions | TC-COM-01 | Planned |
| FR-COM-02 | S-29 | decisions | TC-COM-02 | Planned |
| FR-COM-03 | S-29 | decisions, workflow | TC-WF-11 (T11), TC-COM-03 (justification required) | Planned |
| FR-COM-04 | S-29 | workflow | TC-WF-10b (T10 return with reason) | Planned |
| FR-COM-05 | S-30 | decisions | TC-COM-04 | Planned |
| FR-FUP-01 | S-05 | notifications | TC-NOT-02 (all four parties notified) | Planned |
| FR-FUP-02 | S-14, S-24 | implementation | TC-FUP-01 (overdue flag) | Planned |
| FR-FUP-03 | S-21 | implementation | = TC-WF-15/16 | Planned |
| FR-FUP-04 | S-14 | workflow | = TC-WF-17 | Planned |
| FR-SYS-01 | S-05 | notifications | TC-NOT-03 (mark as read) | Planned |
| FR-SYS-02 | S-11, S-14, S-21 | workflow | TC-WF-18 (timeline entry per transition) | Planned |
| FR-SYS-03 | S-18 | audit | TC-AUD-02 (status change logged) | Planned |
| FR-SYS-04 | many | files | TC-FILE-01…04 | Planned |
| FR-SYS-05 | — | db | TC-SYS-01 (data persists after server restart) | Planned |
| FR-SYS-06 | all forms | all | covered by validation cases above | Planned |
| FR-SYS-07 | S-19 | notifications | TC-NOT-04 | Planned |
| FR-SYS-08 | — | seed | TC-SYS-02 (`db:reset` produces all statuses) | Planned |
| FR-SYS-09 | — | workflow | TC-WF-19 (illegal transition refused) | Planned |

## 3. End-to-end scenario tests (used for the demo and the test document)

| ID | Scenario | Path |
|---|---|---|
| E2E-01 | Upheld complaint, full lifecycle | Register → submit → screen → assign → investigate → request to department → response → request to provider → response → findings → committee upholds → send for implementation → provider reports → researcher verifies → close |
| E2E-02 | Committee returns case | … → committee returns → researcher adds request → resubmits → decision |
| E2E-03 | Dismissed complaint | … → committee dismisses → manager closes |
| E2E-04 | Rejected at screening | Submit → screen → reject with reason → beneficiary sees reason |
| E2E-05 | Implementation report rejected | … → provider reports → researcher rejects → provider reports again → verified → closed |
| E2E-06 | OTP login for each role | Request code → read from simulated notice → log in → correct dashboard |
