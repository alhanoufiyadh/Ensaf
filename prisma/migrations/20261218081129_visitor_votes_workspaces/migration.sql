-- AlterTable
ALTER TABLE "Complaint" ADD COLUMN "researchChecklist" TEXT;

-- AlterTable
ALTER TABLE "InfoRequest" ADD COLUMN "checklist" TEXT;
ALTER TABLE "InfoRequest" ADD COLUMN "draftResponse" TEXT;
ALTER TABLE "InfoRequest" ADD COLUMN "reviewStartedAt" DATETIME;

-- AlterTable
ALTER TABLE "InvestigationReport" ADD COLUMN "facts" TEXT;

-- CreateTable
CREATE TABLE "CommitteeVote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "complaintId" INTEGER NOT NULL,
    "memberId" INTEGER NOT NULL,
    "outcome" TEXT NOT NULL,
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CommitteeVote_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "Complaint" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CommitteeVote_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "identityType" TEXT,
    "identityNumber" TEXT,
    "jobTitle" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isVisitor" BOOLEAN NOT NULL DEFAULT false,
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "lastLoginAt" DATETIME,
    "teamId" INTEGER,
    "departmentId" INTEGER,
    "providerId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ServiceProvider" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("createdAt", "departmentId", "email", "failedLoginCount", "fullName", "id", "identityNumber", "identityType", "isActive", "jobTitle", "lastLoginAt", "lockedUntil", "mobile", "passwordHash", "providerId", "role", "teamId", "updatedAt") SELECT "createdAt", "departmentId", "email", "failedLoginCount", "fullName", "id", "identityNumber", "identityType", "isActive", "jobTitle", "lastLoginAt", "lockedUntil", "mobile", "passwordHash", "providerId", "role", "teamId", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_mobile_key" ON "User"("mobile");
CREATE UNIQUE INDEX "User_identityNumber_key" ON "User"("identityNumber");
CREATE INDEX "User_role_idx" ON "User"("role");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "CommitteeVote_complaintId_memberId_key" ON "CommitteeVote"("complaintId", "memberId");
