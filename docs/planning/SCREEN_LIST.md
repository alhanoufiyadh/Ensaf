# Ensaf | إنصاف — Screen List

Every screen is Arabic, RTL and responsive. Screens shared by several roles are counted once.
Total: **31 screens** — 30 core (6 public/shared + 24 role-specific) and 1 optional. Screens marked *(Could)* are built only if time remains.

## 1. Layout and visual identity (applies to every screen)

- **Shell:** a right-side navigation rail (RTL) with the role's menu, a top bar with the page title, a notification bell with an unread count, and a user menu. On phones the rail becomes a drawer.
- **Colors:** deep emerald `#0B5D45` (primary), darker `#073F2F` (hover/headers), warm white `#FAF8F3` (background), white cards, neutral grays `#1F2933` / `#52606D` / `#E4E7EB`. Status colors are muted (amber = waiting, blue = in progress, emerald = done, red = rejected/overdue).
- **Type:** IBM Plex Sans Arabic (free, Google Fonts, self-hosted through `next/font`), 16 px body.
- **Logo:** an original text mark «إنصاف» with a simple balance-line glyph. No emblem, palm or swords, and no government name. Footer: «مشروع تدريبي — جهة افتراضية».
- **Components:** status badge, data table (search, filters, sort, pagination), vertical timeline, file uploader, empty states, inline form errors, confirmation dialog for irreversible actions.
- No gradients, emojis or decorative animations.

## 2. Public and shared screens

| ID | Screen | Route | Purpose / main actions | Req |
|---|---|---|---|---|
| S-01 | Landing | `/` | Explains the service in three steps; buttons: Log in, Register | NFR-13 |
| S-02 | Login — email & password | `/login` | Email + password, link to OTP login and to registration | FR-AUTH-02 |
| S-03 | Login — mobile & OTP | `/login/otp` | Step 1: mobile number → send code. Step 2: enter code, resend after 60 s. Shows the simulated SMS notice | FR-AUTH-03/04 |
| S-04 | Beneficiary registration | `/register` | Name, identity type + number, mobile, email, password, confirmation | FR-AUTH-01 |
| S-05 | Notifications center | `/notifications` | List of notifications, mark one / all as read, link to item. All roles | FR-SYS-01 |
| S-06 | Profile & password | `/profile` | View own data, change password. All roles | FR-AUTH-10 |
| — | 403 / 404 / error pages | — | Arabic messages with a link back (not counted as screens) | FR-AUTH-07 |

## 3. Beneficiary (المستفيد)

| ID | Screen | Route | Purpose / main actions | Req |
|---|---|---|---|---|
| S-07 | Beneficiary dashboard | `/beneficiary` | Counts (open / awaiting decision / closed), latest updates, "New complaint" button | FR-BEN-03 |
| S-08 | New complaint | `/beneficiary/complaints/new` | Form: provider, category, subject, description, incident date, provider reference, attachments | FR-BEN-01 |
| S-09 | Submission confirmation | `/beneficiary/complaints/[id]/submitted` | Shows the reference number, next steps, link to tracking | FR-BEN-02 |
| S-10 | My complaints | `/beneficiary/complaints` | Table with search by reference number, status filter | FR-BEN-03/08 |
| S-11 | Complaint details (public view) | `/beneficiary/complaints/[id]` | Summary, public timeline, my attachments + add more, final decision card | FR-BEN-04/05 |

## 4. Complaint Manager (مدير الشكاوى)

| ID | Screen | Route | Purpose / main actions | Req |
|---|---|---|---|---|
| S-12 | Admin dashboard | `/admin` | KPI tiles, complaints by status (bar), by provider, overdue lists | FR-ADM-05 |
| S-13 | All complaints | `/admin/complaints` | Search, filters, sorting, pagination | FR-ADM-01 |
| S-14 | Complaint management view | `/admin/complaints/[id]` | Full details in tabs (details, documents, correspondence, findings, decision, timeline, audit). Action panel depends on status: start screening, reject, assign/reassign, send for implementation, close | FR-ADM-02/03/04/08/09 |
| S-15 | Users list | `/admin/users` | Filter by role, activate/deactivate | FR-ADM-06 |
| S-16 | Create / edit user | `/admin/users/new`, `/admin/users/[id]` | Role, link to team / department / provider | FR-ADM-06 |
| S-17 | Reference data | `/admin/settings` | Tabs: providers, departments, teams, categories (add, edit, activate) | FR-ADM-07 |
| S-18 | Audit log | `/admin/audit` | Filter by user, action, date | FR-ADM-10 |
| S-19 | Simulated outbox | `/admin/outbox` | Emails/SMS the system "would have sent" | FR-SYS-07 |

## 5. Researcher (الباحث)

| ID | Screen | Route | Purpose / main actions | Req |
|---|---|---|---|---|
| S-20 | Researcher dashboard / my cases | `/researcher` | My cases by status, overdue requests, returned cases | FR-RES-01 |
| S-21 | Case workspace | `/researcher/complaints/[id]` | Tabs: details & documents, requests (new request dialog, cancel), internal notes, findings & recommendation (save draft, submit to committee), timeline. Shows "Verify implementation" panel when a report is waiting | FR-RES-02…10 |

## 6. Internal department representative (ممثل الإدارة)

| ID | Screen | Route | Purpose / main actions | Req |
|---|---|---|---|---|
| S-22 | Department requests inbox | `/department` | Tabs: open, overdue, answered | FR-DEP-01 |
| S-23 | Request & response | `/department/requests/[id]` | Question, complaint summary, attachments; response form with uploads | FR-DEP-02/03 |

## 7. Service provider representative (ممثل مقدم الخدمة)

| ID | Screen | Route | Purpose / main actions | Req |
|---|---|---|---|---|
| S-24 | Provider dashboard | `/provider` | Open requests, decisions to implement, overdue items | FR-SP-01/03 |
| S-25 | Request & official response | `/provider/requests/[id]` | Same layout as S-23 | FR-SP-02 |
| S-26 | Decisions to implement | `/provider/decisions` | List with due dates and status | FR-SP-03 |
| S-27 | Decision & implementation report | `/provider/decisions/[id]` | Decision and required action; report form with evidence; history of earlier reports | FR-SP-04 |

## 8. Committee member (عضو اللجنة)

| ID | Screen | Route | Purpose / main actions | Req |
|---|---|---|---|---|
| S-28 | Committee queue | `/committee` | Cases awaiting decision, count of decisions this month | FR-COM-01 |
| S-29 | Case review & decision | `/committee/complaints/[id]` | Read-only case file with findings and recommendation; decision form; "Return for investigation" dialog | FR-COM-02/03/04 |
| S-30 | Past decisions | `/committee/decisions` | Table of decisions with outcome filter | FR-COM-05 |

## 9. Optional

| ID | Screen | Route | Purpose | Req |
|---|---|---|---|---|
| S-31 *(Could)* | Printable decision letter | `/complaints/[id]/decision/print` | Print-friendly view of the decision | FR-FUP-01 |

## 10. Shared components reused across screens

| Component | Used in |
|---|---|
| `StatusBadge` | S-10, S-11, S-13, S-14, S-20, S-21, S-22, S-24, S-28 |
| `ComplaintTimeline` | S-11 (public only), S-14, S-21, S-29 |
| `AttachmentList` + `FileUploader` | S-08, S-11, S-14, S-21, S-23, S-25, S-27, S-29 |
| `ComplaintSummaryCard` | S-11, S-14, S-21, S-23, S-25, S-27, S-29 |
| `DataTable` (search/filter/sort/paginate) | S-10, S-13, S-15, S-18, S-19, S-22, S-26, S-30 |
| `StatCard` | All dashboards |

Wireframes (DEL-03) will be drawn from this list. The user manual will use real screenshots of the same screen IDs.
