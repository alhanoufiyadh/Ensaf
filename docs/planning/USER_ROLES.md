# Ensaf | إنصاف — User Roles and Permissions

## 1. Roles

| Code | Arabic name | Who | Created by | Linked to |
|---|---|---|---|---|
| `BENEFICIARY` | المستفيد | Citizen, resident or visitor who files a complaint | Self-registration | Identity type + number |
| `ADMIN` | مدير الشكاوى | Complaint Manager. Handles intake, distribution, oversight, closure, users | Seed / another admin | — |
| `RESEARCHER` | الباحث | Investigates assigned complaints | Admin | One team |
| `DEPARTMENT_REP` | ممثل إدارة داخلية | Answers clarification requests for an internal department | Admin | One department |
| `PROVIDER_REP` | ممثل مقدم الخدمة | Responds and reports implementation for one service provider | Admin | One service provider |
| `COMMITTEE_MEMBER` | عضو اللجنة | Reviews cases and issues final decisions | Admin | — |

Each user has exactly **one** role. This keeps the permission model simple to explain and test. A person who needs two roles gets two accounts (assumption).

## 2. How permissions are enforced (PDF-18)

1. **Login** creates a `Session` row with a random 32-byte token. The cookie holds only the token (httpOnly, SameSite=Lax, Secure in production, 8 h).
2. **Every request** loads the session → user → role on the server. Expired sessions and deactivated users are rejected.
3. **Route groups** are protected by role: `/beneficiary/*`, `/admin/*`, `/researcher/*`, `/department/*`, `/provider/*`, `/committee/*`. A wrong role gets 403.
4. **Server actions** call `requireRole(...)` and then an **ownership check** (e.g. "is this researcher assigned to this complaint?", "is this request addressed to my provider?"). Hiding a button in the UI is never the only protection.
5. **Status changes** go through one `transition(complaintId, toStatus, actor)` function that looks up the transition table (BUSINESS_RULES §1.3) and refuses anything not listed for that role.
6. **Data shaping:** queries for providers and departments select only the allowed fields (BR-PRV-01).

## 3. Role–permission matrix

Legend: ✔ allowed · **Own** limited to own records · **Asg** only complaints assigned to me · **Org** only my department/provider · — not allowed

### 3.1 Account and access

| Permission | BEN | ADMIN | RES | DEP | PROV | COM |
|---|---|---|---|---|---|---|
| Self-register | ✔ | — | — | — | — | — |
| Log in with email + password | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Log in with mobile + OTP | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Change own password | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| View own notifications | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Create / edit / deactivate users | — | ✔ | — | — | — | — |
| Manage providers, departments, teams, categories | — | ✔ | — | — | — | — |
| View system audit log | — | ✔ | — | — | — | — |
| View simulated outbox | — | ✔ | — | — | — | — |

### 3.2 Complaints

| Permission | BEN | ADMIN | RES | DEP | PROV | COM |
|---|---|---|---|---|---|---|
| Submit complaint | ✔ | — | — | — | — | — |
| View complaint list | Own | All | Asg | — | — | Committee queue + decided |
| View complaint details | Own (public view) | All | Asg | Summary for Org requests | Summary for Org | Cases in / past committee |
| View beneficiary contact details | Own | ✔ | ✔ (Asg) | — | — | ✔ |
| Add attachment to complaint | Own, open | — | Asg | — | — | — |
| Download attachments | Own uploads + decision | ✔ | Asg | Complaint + own request | Complaint + own request | ✔ |
| View public timeline | Own | ✔ | Asg | — | — | ✔ |
| View internal notes & correspondence | — | ✔ | Asg | Own requests only | Own requests only | ✔ |
| Withdraw complaint *(Could)* | Own, before assignment | — | — | — | — | — |

### 3.3 Workflow actions (maps to transitions T1–T18)

| Action | BEN | ADMIN | RES | DEP | PROV | COM |
|---|---|---|---|---|---|---|
| T2 Start screening | — | ✔ | — | — | — | — |
| T3 Reject at screening | — | ✔ | — | — | — | — |
| T4/T5 Assign / reassign | — | ✔ | — | — | — | — |
| T6 Start investigation | — | — | Asg | — | — | — |
| Send information request (→ T7) | — | — | Asg | — | — | — |
| Cancel information request | — | — | Asg | — | — | — |
| Respond to information request (→ T8) | — | — | — | Org | Org | — |
| Add internal note | — | ✔ | Asg | — | — | — |
| Write findings & recommendation | — | — | Asg | — | — | — |
| T9 Submit to committee | — | — | Asg | — | — | — |
| T10 Return for investigation | — | — | — | — | — | ✔ |
| T11 Issue final decision | — | — | — | — | — | ✔ |
| T12 Send decision for implementation | — | ✔ | — | — | — | — |
| T13 Close dismissed complaint | — | ✔ | — | — | — | — |
| T14 Report implementation | — | — | — | — | Org | — |
| T15/T16 Reject / verify implementation | — | — | Asg | — | — | — |
| T17 Close resolved complaint | — | ✔ | — | — | — | — |

### 3.4 Dashboards

| Dashboard | Shows |
|---|---|
| Beneficiary | My open / closed complaints, latest updates, "submit new complaint" |
| Admin | Totals by status, new this week, awaiting screening, overdue requests, overdue implementation, average days to close, top providers by complaints |
| Researcher | My active cases by status, overdue requests I sent, cases returned by committee |
| Department | Open / overdue / answered requests |
| Provider | Open requests, decisions to implement (with due dates), overdue items |
| Committee | Cases awaiting decision, decisions issued this month by outcome |

## 4. Demo accounts (seed; all fictional)

Password for every demo account: written in the seed file and README only, not in the documentation screenshots. The OTP login works for every account through the simulated SMS.

| Role | Name (fictional) | Email | Linked to |
|---|---|---|---|
| ADMIN | نورة العتيبي | admin@ensaf.test | — |
| RESEARCHER | فهد القحطاني | researcher1@ensaf.test | فريق قطاع الاتصالات |
| RESEARCHER | ريم الشهري | researcher2@ensaf.test | فريق قطاع الخدمات العامة |
| DEPARTMENT_REP | خالد الدوسري | legal@ensaf.test | الإدارة القانونية |
| DEPARTMENT_REP | سارة الزهراني | inspection@ensaf.test | إدارة الرقابة الفنية |
| PROVIDER_REP | ماجد الحربي | rep@sahab-telecom.test | شركة سحاب للاتصالات (fictional) |
| PROVIDER_REP | هند المطيري | rep@noor-energy.test | شركة نور للطاقة (fictional) |
| COMMITTEE_MEMBER | د. عبدالله السبيعي | committee1@ensaf.test | — |
| COMMITTEE_MEMBER | أ. لمياء الغامدي | committee2@ensaf.test | — |
| BENEFICIARY | محمد العمري (citizen) | mohammed@example.test | National ID 1xxxxxxxxx |
| BENEFICIARY | أمينة يوسف (resident) | amina@example.test | Iqama 2xxxxxxxxx |
| BENEFICIARY | John Carter (visitor) | john@example.test | Passport |
| BENEFICIARY | Yuki Tanaka (visitor from Japan; writes in Japanese, interface opens in English) | yuki.tanaka@example.test | Passport |

The `.test` domain is reserved and never receives real email.
