import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { lookups } from "@/server/services/complaints";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { UserForm } from "@/components/admin/UserForm";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, personName } from "@/lib/i18n/labels";
import { fmtDateTime } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("تعديل مستخدم", "Edit user") };
}

export default async function EditUser({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("ADMIN");
  const id = Number((await params).id);
  const u = Number.isInteger(id) ? await db.user.findUnique({ where: { id }, include: { specializations: true } }) : null;
  if (!u) notFound();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const [lk, log] = await Promise.all([lookups(), db.auditLog.findMany({ where: { OR: [{ userId: u.id }, { entityType: "User", entityId: String(u.id) }] }, orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { fullName: true, fullNameEn: true } } } })]);
  return (
    <>
      <PageHeader crumbs={[{ label: t("المستخدمون", "Users"), href: "/admin/users" }, { label: u.fullName }]} title={personName(u, locale)} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card><CardBody>
          <UserForm user={{ ...u, specializations: u.specializations.map((s) => s.categoryId) }} teams={lk.teams} departments={lk.departments} providers={lk.providers} categories={lk.categories} />
        </CardBody></Card>
        <Card>
          <CardHeader title={t("آخر النشاط", "Recent activity")} />
          <CardBody>
            <ul className="space-y-2 text-xs">
              {log.map((a) => (
                <li key={a.id} className="flex justify-between gap-2"><span className="text-ink-700">{L.audit(a.action)}{a.user && a.userId !== u.id ? ` — ${personName(a.user, locale)}` : ""}</span><span className="num shrink-0 text-ink-400">{fmtDateTime(a.createdAt, locale)}</span></li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
