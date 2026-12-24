-- AlterTable
ALTER TABLE "Complaint" ADD COLUMN "originalDescription" TEXT;
ALTER TABLE "Complaint" ADD COLUMN "originalLanguage" TEXT;
ALTER TABLE "Complaint" ADD COLUMN "translatedAt" DATETIME;
ALTER TABLE "Complaint" ADD COLUMN "translationTarget" TEXT;
