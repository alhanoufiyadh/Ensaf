import type { Metadata } from "next";
import { requireRole } from "@/server/auth/guards";
import { lookups } from "@/server/services/complaints";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { UserForm } from "@/components/admin/UserForm";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("مستخدم جديد", "New user") };
}

export default async function NewUser() {
  await requireRole("ADMIN");
  const t = translator((await getPreferences()).locale);
  const lk = await lookups();
  return (
    <div className="max-w-3xl">
      <PageHeader crumbs={[{ label: t("المستخدمون", "Users"), href: "/admin/users" }, { label: t("مستخدم جديد", "New user") }]} title={t("مستخدم جديد", "New user")} />
      <Card><CardBody><UserForm teams={lk.teams} departments={lk.departments} providers={lk.providers} categories={lk.categories} /></CardBody></Card>
    </div>
  );
}
