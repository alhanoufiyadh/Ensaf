import Link from "next/link";
import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { EmptyState } from "@/components/ui/States";
import { Table, THead, Th, Tr, Td, Pagination } from "@/components/ui/Table";
import { ROLES, PAGE_SIZE } from "@/lib/constants";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, personName } from "@/lib/i18n/labels";

import { fmtRelative } from "@/lib/format";
import { sp1, type SP } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("المستخدمون والصلاحيات", "Users and permissions") };
}

export default async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const sp = await searchParams;
  const q = sp1(sp, "q")?.trim();
  const page = Math.max(1, Number(sp1(sp, "page") ?? 1) || 1);
  const where: Prisma.UserWhereInput = {
    ...(sp1(sp, "role") ? { role: sp1(sp, "role") } : {}),
    ...(sp1(sp, "active") ? { isActive: sp1(sp, "active") === "1" } : {}),
    ...(q ? { OR: [{ fullName: { contains: q } }, { email: { contains: q.toLowerCase() } }, { mobile: { contains: q } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({ where, include: { team: true, department: true, provider: true }, orderBy: [{ role: "asc" }, { fullName: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.user.count({ where }),
  ]);
  return (
    <>
      <PageHeader title={t("المستخدمون والصلاحيات", "Users and permissions")} description={t("حسابات الموظفين والجهات. يسجّل المستفيدون حساباتهم بأنفسهم.", "Staff and organisation accounts. Beneficiaries register themselves.")} actions={<LinkButton href="/admin/users/new" icon={<UserPlus className="size-4" aria-hidden />}>{t("مستخدم جديد", "New user")}</LinkButton>} />
      <Card>
        <FilterBar path="/admin/users" sp={sp} searchPlaceholder={t("الاسم أو البريد أو الجوال", "Name, email or mobile")} filters={[
          { type: "select", name: "role", label: t("الدور", "Role"), options: ROLES.map((r) => ({ value: r, label: L.role(r) })) },
          { type: "select", name: "active", label: t("الحالة", "Status"), options: [{ value: "1", label: t("نشط", "Active") }, { value: "0", label: t("معطّل", "Disabled") }] },
        ]} />
        {rows.length === 0 ? <EmptyState title={t("لا يوجد مستخدمون مطابقون", "No matching users")} /> : (
          <Table>
            <THead><Th>{t("الاسم", "Name")}</Th><Th>{t("الدور", "Role")}</Th><Th>{t("الجهة", "Organisation")}</Th><Th>{t("البريد", "Email")}</Th><Th>{t("آخر دخول", "Last sign-in")}</Th><Th>{t("الحالة", "Status")}</Th></THead>
            <tbody>
              {rows.map((u) => (
                <Tr key={u.id}>
                  <Td><Link href={`/admin/users/${u.id}`} className="font-medium text-ink-900 hover:text-brand-700">{personName(u, locale)}</Link>{(locale === "en" ? u.jobTitleEn ?? u.jobTitle : u.jobTitle) && <span dir="auto" className="block text-2xs text-ink-500">{locale === "en" ? u.jobTitleEn ?? u.jobTitle : u.jobTitle}</span>}</Td>
                  <Td className="whitespace-nowrap text-ink-700">{L.role(u.role)}</Td>
                  <Td className="text-ink-600">{u.team || u.department || u.provider ? refName(u.team ?? u.department ?? u.provider, locale) : "—"}</Td>
                  <Td className="ltr text-ink-600">{u.email}</Td>
                  <Td suppressHydrationWarning className="num whitespace-nowrap text-ink-500">{u.lastLoginAt ? fmtRelative(u.lastLoginAt, new Date(), locale) : "—"}</Td>
                  <Td>{u.isActive ? <Badge tone="success">{t("نشط", "Active")}</Badge> : <Badge tone="neutral">{t("معطّل", "Disabled")}</Badge>}{u.lockedUntil && u.lockedUntil > new Date() && <Badge tone="danger" className="ms-1">{t("مقفل مؤقتاً", "Temporarily locked")}</Badge>}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} path="/admin/users" sp={sp} />
      </Card>
    </>
  );
}
