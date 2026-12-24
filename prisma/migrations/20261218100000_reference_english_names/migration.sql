-- English names for reference data (the UI shows them when the interface language is English).
-- Additive only: nullable columns; existing rows are filled in by their Arabic name.
ALTER TABLE "ServiceProvider" ADD COLUMN "nameEn" TEXT;
ALTER TABLE "Department" ADD COLUMN "nameEn" TEXT;
ALTER TABLE "Team" ADD COLUMN "nameEn" TEXT;
ALTER TABLE "ComplaintCategory" ADD COLUMN "nameEn" TEXT;
ALTER TABLE "ComplaintCategory" ADD COLUMN "descriptionEn" TEXT;

UPDATE "ServiceProvider" SET "nameEn" = 'Sahab Telecom' WHERE "nameAr" = 'شركة سحاب للاتصالات';
UPDATE "ServiceProvider" SET "nameEn" = 'Madar Mobile' WHERE "nameAr" = 'شركة مدار للاتصالات المتنقلة';
UPDATE "ServiceProvider" SET "nameEn" = 'Noor Energy' WHERE "nameAr" = 'شركة نور للطاقة';
UPDATE "ServiceProvider" SET "nameEn" = 'Al-Waha Water' WHERE "nameAr" = 'شركة مياه الواحة';
UPDATE "ServiceProvider" SET "nameEn" = 'Naqil Air' WHERE "nameAr" = 'شركة ناقل للطيران';
UPDATE "ServiceProvider" SET "nameEn" = 'Bawaba Online Store' WHERE "nameAr" = 'متجر بوابة الإلكتروني';
UPDATE "ServiceProvider" SET "nameEn" = 'Al-Rowad Bank' WHERE "nameAr" = 'مصرف الرواد';

UPDATE "ComplaintCategory" SET "nameEn" = 'Billing and charges', "descriptionEn" = 'Charges that are not due, or billing errors' WHERE "nameAr" = 'الفوترة والرسوم';
UPDATE "ComplaintCategory" SET "nameEn" = 'Service quality', "descriptionEn" = 'Service below the agreed level or approved standards' WHERE "nameAr" = 'جودة الخدمة';
UPDATE "ComplaintCategory" SET "nameEn" = 'Service outage', "descriptionEn" = 'Full or partial interruption of the service' WHERE "nameAr" = 'انقطاع الخدمة';
UPDATE "ComplaintCategory" SET "nameEn" = 'Contract and subscription terms', "descriptionEn" = 'Renewal, cancellation, changed terms and refunds' WHERE "nameAr" = 'شروط العقد والاشتراك';
UPDATE "ComplaintCategory" SET "nameEn" = 'Customer service handling', "descriptionEn" = 'No response to reports, or poor handling' WHERE "nameAr" = 'تعامل خدمة العملاء';
UPDATE "ComplaintCategory" SET "nameEn" = 'Delay in delivery or fulfilment', "descriptionEn" = 'Announced service timelines were exceeded' WHERE "nameAr" = 'التأخر في التسليم أو التنفيذ';
UPDATE "ComplaintCategory" SET "nameEn" = 'Safety and security', "descriptionEn" = 'Safety risks caused by the service' WHERE "nameAr" = 'السلامة والأمان';

UPDATE "Department" SET "nameEn" = 'Legal Department' WHERE "nameAr" = 'الإدارة القانونية';
UPDATE "Department" SET "nameEn" = 'Technical Inspection Department' WHERE "nameAr" = 'إدارة الرقابة الفنية';
UPDATE "Department" SET "nameEn" = 'Licensing and Compliance Department' WHERE "nameAr" = 'إدارة التراخيص والامتثال';

UPDATE "Team" SET "nameEn" = 'Telecom and Financial Services Team' WHERE "nameAr" = 'فريق الاتصالات والخدمات المالية';
UPDATE "Team" SET "nameEn" = 'Public Services and Commerce Team' WHERE "nameAr" = 'فريق الخدمات العامة والتجارة';
