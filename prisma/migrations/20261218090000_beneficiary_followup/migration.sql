CREATE TABLE "ComplaintDraft" (
  "userId" INTEGER NOT NULL PRIMARY KEY,
  "fields" TEXT,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ComplaintDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ComplaintSatisfaction" (
  "complaintId" INTEGER NOT NULL PRIMARY KEY,
  "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
  "feedback" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ComplaintSatisfaction_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "Complaint" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "DeadlineReminder" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
