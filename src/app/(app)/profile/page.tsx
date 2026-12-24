import type { Metadata } from "next";
import { isSharedDemoAccount } from "@/lib/demo";
import { jobTitleOf, personName } from "@/lib/i18n/labels";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, DescriptionList } from "@/components/ui/Card";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/Form";
import { changePasswordAction, updateProfileAction } from "@/server/actions/account";
import { fmtDateTime } from "@/lib/format";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName } from "@/lib/i18n/labels";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الملف الشخصي", "Profile") };
}

export default async function ProfilePage() {
  const me = await requireRole();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const shared = isSharedDemoAccount(me.email);
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id }, include: { team: true, department: true, provider: true } });
  return (
    <>
      <PageHeader title={t("الملف الشخصي", "Profile")} description={t("بيانات حسابك. لتعديل الاسم أو الهوية أو البريد تواصل مع مدير النظام.", "Your account details. To change your name, ID or email, contact the system administrator.")} />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title={t("بيانات الحساب", "Account details")} />
          <CardBody className="space-y-6">
            <DescriptionList
              items={[
                { label: t("الاسم الكامل", "Full name"), value: <bdi>{personName(u, locale)}</bdi> },
                { label: t("الدور", "Role"), value: L.role(me.role) },
                { label: t("البريد الإلكتروني", "Email"), value: <span className="ltr">{u.email}</span> },
                ...(u.identityType ? [{ label: L.identity(u.identityType), value: <span className="ltr num">{u.identityNumber}</span> }] : []),
                ...(u.jobTitle ? [{ label: t("المسمى الوظيفي", "Job title"), value: <bdi>{jobTitleOf(u, locale)}</bdi> }] : []),
                ...(u.team ? [{ label: t("الفريق", "Team"), value: refName(u.team, locale) }] : []),
                ...(u.department ? [{ label: t("الإدارة", "Department"), value: refName(u.department, locale) }] : []),
                ...(u.provider ? [{ label: t("مقدم الخدمة", "Service provider"), value: refName(u.provider, locale) }] : []),
                { label: t("آخر دخول", "Last sign-in"), value: <span className="num">{fmtDateTime(u.lastLoginAt, locale)}</span> },
              ]}
            />
            <ActionForm action={updateProfileAction} className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
              <TextField disabled={shared} name="mobile" label={t("رقم الجوال", "Mobile number")} defaultValue={u.mobile} ltr inputMode="numeric" hint={t("يُستخدم لرمز التحقق. الصيغة 05XXXXXXXX", "Used for verification codes. Format: 05XXXXXXXX")} wrapperClass="min-w-[240px] flex-1" required />
              <SubmitButton variant="secondary" disabled={shared}>{t("حفظ", "Save")}</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={t("تغيير كلمة المرور", "Change password")} description={t("8 أحرف على الأقل، تتضمن حرفاً إنجليزياً ورقماً.", "At least 8 characters, including an English letter and a number.")} />
          <CardBody>
            {shared && <p role="note" className="mb-4 rounded-md bg-warning-50 px-3 py-2 text-sm text-warning-700">{t("هذا حساب تجريبي مشترك بين الزوار، لذلك كلمة المرور ورقم الجوال للقراءة فقط.", "This demo account is shared by every visitor, so its password and mobile number are read-only.")}</p>}
            <ActionForm action={changePasswordAction} resetOnSuccess className="space-y-4">
              <TextField disabled={shared} name="current" type="password" label={t("كلمة المرور الحالية", "Current password")} autoComplete="current-password" required ltr />
              <TextField disabled={shared} name="password" type="password" label={t("كلمة المرور الجديدة", "New password")} autoComplete="new-password" required ltr />
              <TextField disabled={shared} name="confirm" type="password" label={t("تأكيد كلمة المرور", "Confirm password")} autoComplete="new-password" required ltr />
              <SubmitButton disabled={shared}>{t("تغيير كلمة المرور", "Change password")}</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
