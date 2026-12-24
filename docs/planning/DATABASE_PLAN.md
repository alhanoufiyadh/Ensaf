# Ensaf | إنصاف — Database Plan

Engine: **SQLite** (one file, `prisma/ensaf.db`) through **Prisma ORM 6.x**.
SQLite has no native enums, so enum-like fields are `String` columns. The allowed values are checked in the application (zod + the transition table) and listed below.

Conventions: `id` is an auto-increment integer primary key (easy to read in a demo). Every table has `createdAt`; mutable tables also have `updatedAt`. **PK** = primary key, **FK** = foreign key, **UQ** = unique.

## 1. Entities (16)

### 1.1 Identity and access

**User**
| Column | Type | Key / rule |
|---|---|---|
| id | Int | PK |
| fullName | String | required |
| email | String | UQ |
| mobile | String | UQ, `05xxxxxxxx` |
| passwordHash | String | bcrypt |
| role | String | BENEFICIARY · ADMIN · RESEARCHER · DEPARTMENT_REP · PROVIDER_REP · COMMITTEE_MEMBER |
| identityType | String? | NATIONAL_ID · IQAMA · PASSPORT (beneficiaries only) |
| identityNumber | String? | UQ when present |
| isActive | Boolean | default true |
| failedLoginCount | Int | default 0 |
| lockedUntil | DateTime? | |
| teamId | Int? | FK → Team (researchers) |
| departmentId | Int? | FK → Department (department reps) |
| providerId | Int? | FK → ServiceProvider (provider reps) |
| createdAt, updatedAt | DateTime | |

**Session**
| Column | Type | Key |
|---|---|---|
| id | String | PK, random token (stored as SHA-256 hash) |
| userId | Int | FK → User |
| expiresAt | DateTime | |
| createdAt | DateTime | |

**OtpCode**
| Column | Type | Key |
|---|---|---|
| id | Int | PK |
| userId | Int | FK → User |
| codeHash | String | bcrypt of 6 digits |
| expiresAt | DateTime | +5 min |
| attempts | Int | max 3 |
| consumedAt | DateTime? | single use |
| createdAt | DateTime | |

### 1.2 Reference data

**ServiceProvider** — id PK · nameAr · sector (TELECOM, ENERGY, WATER, TRANSPORT, ECOMMERCE, BANKING) · contactEmail · isActive
**Department** (internal department) — id PK · nameAr UQ · isActive
**Team** — id PK · nameAr UQ · description · isActive
**ComplaintCategory** — id PK · nameAr UQ · isActive (e.g. billing, service quality, service interruption, contract terms, customer service conduct, delivery delay)

### 1.3 Complaint core

**Complaint**
| Column | Type | Key / rule |
|---|---|---|
| id | Int | PK |
| referenceNo | String | UQ, `ENS-YYYY-NNNNNN` |
| beneficiaryId | Int | FK → User |
| providerId | Int | FK → ServiceProvider |
| categoryId | Int | FK → ComplaintCategory |
| subject | String | 10–150 chars |
| description | String | 30–3000 chars |
| incidentDate | DateTime | |
| providerReference | String? | invoice / account no. |
| status | String | one of the 12 statuses (BUSINESS_RULES §1.2) |
| teamId | Int? | FK → Team |
| researcherId | Int? | FK → User |
| returnCount | Int | default 0, committee returns |
| implementationDueDate | DateTime? | set at T12 |
| submittedAt | DateTime | |
| closedAt | DateTime? | |
| createdAt, updatedAt | DateTime | |

Indexes: `status`, `beneficiaryId`, `researcherId`, `providerId`, `submittedAt`.

**StatusHistory** (the timeline)
id PK · complaintId FK → Complaint · fromStatus String? · toStatus String · actorId FK → User · comment String? · isPublic Boolean (shown to the beneficiary) · createdAt

**Attachment**
| Column | Type | Key |
|---|---|---|
| id | Int | PK |
| complaintId | Int | FK → Complaint (always set) |
| infoRequestId | Int? | FK → InfoRequest (set if attached to a request or its response) |
| implementationReportId | Int? | FK → ImplementationReport |
| context | String | COMPLAINT · REQUEST · RESPONSE · IMPLEMENTATION · DECISION |
| originalName | String | |
| storedName | String | UQ random name on disk |
| mimeType | String | |
| sizeBytes | Int | ≤ 5 MB |
| uploadedById | Int | FK → User |
| createdAt | DateTime | |

### 1.4 Investigation

**InfoRequest** (request + its single response)
| Column | Type | Key |
|---|---|---|
| id | Int | PK |
| complaintId | Int | FK → Complaint |
| requestedById | Int | FK → User (researcher) |
| targetType | String | DEPARTMENT · PROVIDER |
| departmentId | Int? | FK → Department (if DEPARTMENT) |
| providerId | Int? | FK → ServiceProvider (if PROVIDER) |
| question | String | |
| dueDate | DateTime | |
| status | String | OPEN · ANSWERED · CANCELLED |
| responseText | String? | |
| respondedById | Int? | FK → User |
| respondedAt | DateTime? | |
| cancelReason | String? | |
| createdAt, updatedAt | DateTime | |

Check (in the app): exactly one of `departmentId` / `providerId` is set and it matches `targetType`. A provider request must target the complaint's own provider.

**InternalNote** — id PK · complaintId FK · authorId FK → User · body · createdAt

**InvestigationReport** (one per complaint, updated until submitted)
id PK · complaintId FK UQ · researcherId FK → User · findings · recommendedOutcome (UPHELD · PARTIALLY_UPHELD · DISMISSED) · recommendationText · submittedAt DateTime? · createdAt · updatedAt

**CommitteeReturn** (history of returns)
id PK · complaintId FK · memberId FK → User · reason · createdAt

### 1.5 Decision and follow-up

**Decision**
id PK · complaintId FK **UQ** · outcome (UPHELD · PARTIALLY_UPHELD · DISMISSED) · decisionText · justification · correctiveAction String? · issuedById FK → User · issuedAt

**ImplementationReport**
id PK · complaintId FK · decisionId FK → Decision · submittedById FK → User · description · status (SUBMITTED · VERIFIED · REJECTED) · reviewedById FK → User? · reviewNote String? · reviewedAt DateTime? · createdAt

### 1.6 Notifications and audit

**Notification** — id PK · userId FK → User · title · body · link · isRead Boolean · createdAt

**SimulatedMessage** (fake email/SMS outbox) — id PK · channel (SMS · EMAIL) · recipient · subject? · body · relatedUserId FK? · createdAt

**AuditLog** (append-only)
id PK · userId FK? (null for anonymous actions such as failed logins) · action (e.g. LOGIN, LOGIN_FAILED, OTP_SENT, COMPLAINT_CREATED, STATUS_CHANGED, FILE_UPLOADED, USER_UPDATED …) · entityType · entityId · details (JSON string) · ipAddress? · createdAt

> Count: User, Session, OtpCode, ServiceProvider, Department, Team, ComplaintCategory, Complaint, StatusHistory, Attachment, InfoRequest, InternalNote, InvestigationReport, CommitteeReturn, Decision, ImplementationReport, Notification, SimulatedMessage, AuditLog = **19 tables** (16 business entities + 3 technical: Session, OtpCode, SimulatedMessage).

## 2. Relationships

| Relationship | Cardinality |
|---|---|
| User (beneficiary) → Complaint | 1 : N |
| User (researcher) → Complaint (assigned) | 1 : N |
| Team → User (researchers) | 1 : N |
| Team → Complaint | 1 : N |
| Department → User (reps) | 1 : N |
| ServiceProvider → User (reps) | 1 : N |
| ServiceProvider → Complaint | 1 : N |
| ComplaintCategory → Complaint | 1 : N |
| Complaint → StatusHistory | 1 : N |
| Complaint → Attachment | 1 : N |
| Complaint → InfoRequest | 1 : N |
| InfoRequest → Attachment | 1 : N |
| Complaint → InternalNote | 1 : N |
| Complaint → InvestigationReport | 1 : 0..1 |
| Complaint → CommitteeReturn | 1 : N |
| Complaint → Decision | 1 : 0..1 |
| Decision → ImplementationReport | 1 : N |
| ImplementationReport → Attachment | 1 : N |
| User → Notification / Session / OtpCode / AuditLog | 1 : N |

## 3. ERD

```mermaid
erDiagram
    USER ||--o{ COMPLAINT : "files (beneficiary)"
    USER ||--o{ COMPLAINT : "investigates (researcher)"
    TEAM ||--o{ USER : "has researchers"
    TEAM ||--o{ COMPLAINT : "handles"
    DEPARTMENT ||--o{ USER : "has reps"
    SERVICE_PROVIDER ||--o{ USER : "has reps"
    SERVICE_PROVIDER ||--o{ COMPLAINT : "is subject of"
    COMPLAINT_CATEGORY ||--o{ COMPLAINT : "classifies"
    COMPLAINT ||--o{ STATUS_HISTORY : "timeline"
    COMPLAINT ||--o{ ATTACHMENT : "has"
    COMPLAINT ||--o{ INFO_REQUEST : "has"
    DEPARTMENT ||--o{ INFO_REQUEST : "receives"
    SERVICE_PROVIDER ||--o{ INFO_REQUEST : "receives"
    INFO_REQUEST ||--o{ ATTACHMENT : "has"
    COMPLAINT ||--o{ INTERNAL_NOTE : "has"
    COMPLAINT ||--o| INVESTIGATION_REPORT : "has"
    COMPLAINT ||--o{ COMMITTEE_RETURN : "returned"
    COMPLAINT ||--o| DECISION : "receives"
    DECISION ||--o{ IMPLEMENTATION_REPORT : "followed by"
    IMPLEMENTATION_REPORT ||--o{ ATTACHMENT : "evidence"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ SESSION : "has"
    USER ||--o{ OTP_CODE : "has"
    USER ||--o{ AUDIT_LOG : "performs"

    USER { int id PK string email UQ string mobile UQ string role int teamId FK int departmentId FK int providerId FK }
    COMPLAINT { int id PK string referenceNo UQ int beneficiaryId FK int providerId FK int categoryId FK int researcherId FK int teamId FK string status }
    INFO_REQUEST { int id PK int complaintId FK string targetType int departmentId FK int providerId FK string status datetime dueDate }
    DECISION { int id PK int complaintId FK string outcome string justification }
    IMPLEMENTATION_REPORT { int id PK int decisionId FK string status }
    ATTACHMENT { int id PK int complaintId FK int infoRequestId FK int implementationReportId FK string storedName UQ }
```

## 4. Seed data plan (fictional)

| Data | Amount |
|---|---|
| Service providers | 6 (fictional names such as شركة سحاب للاتصالات, شركة نور للطاقة, مياه الواحة, ناقل للنقل, متجر بوابة, مصرف الرواد) |
| Internal departments | 3 (الإدارة القانونية, إدارة الرقابة الفنية, إدارة التراخيص) |
| Teams | 2 |
| Categories | 6 |
| Users | 12 demo accounts (USER_ROLES.md §4) + ~8 extra beneficiaries |
| Complaints | ~40 spread across **every** status, with realistic histories, requests, findings, decisions and implementation reports, so every screen has data in the demo |
| Attachments | A few small sample PDFs/images generated by the seed script |

`npm run db:reset` rebuilds the database and re-seeds it, so the demo can be restarted from a known state.
