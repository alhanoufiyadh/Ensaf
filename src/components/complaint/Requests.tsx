import Link from "next/link";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";
import { labels, refName, subjectOf, personName, descriptionOf } from "@/lib/i18n/labels";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { Inbox } from "lucide-react";
import { db } from "@/lib/db";
import type { SessionUser } from "@/server/auth/session";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, DescriptionList } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, Alert } from "@/components/ui/States";
import { Table, THead, Th, Tr, Td, Pagination } from "@/components/ui/Table";
import { AttachmentList, RequestCard } from "./Blocks";
import { Section } from "./Panels";
import { RespondForm } from "./forms";
import { dueText, fmtDate, fmtDateTime } from "@/lib/format";
import { PAGE_SIZE } from "@/lib/constants";
import { sp1, withParams, type SP } from "@/lib/url";

/** Requests addressed to the user's organisation (department or provider). */
export function requestWhere(u: SessionUser): Prisma.InfoRequestWhereInput {
  return u.role === "DEPARTMENT_REP" ? { departmentId: u.departmentId ?? -1 } : { providerId: u.providerId ?? -1 };
}

const TABS: { key: string; label: [string, string]; where: Prisma.InfoRequestWhereInput }[] = [
  { key: "open", label: ["بانتظار الرد", "Awaiting response"], where: { status: "OPEN" } },
  { key: "answered", label: ["تم الرد", "Answered"], where: { status: "ANSWERED" } },
  { key: "all", label: ["الكل", "All"], where: {} },
];

export async function RequestsInbox({ me, sp, base, title, description }: { me: SessionUser; sp: SP; base: string; title: string; description: string }) {
  const { locale } = await getPreferences();
  const t = translator(locale);
  const L = labels(locale);
  const tab = TABS.find((x) => x.key === sp1(sp, "tab")) ?? TABS[0];
  const page = Math.max(1, Number(sp1(sp, "page") ?? 1) || 1);
  const overdueOnly = sp1(sp, "overdue") === "1";
  const where = { AND: [requestWhere(me), tab.where, overdueOnly ? { status: "OPEN", dueDate: { lt: new Date() } } : {}] };
  const [rows, total, counts] = await Promise.all([
    db.infoRequest.findMany({ where, include: { complaint: { select: { referenceNo: true, subject: true, subjectEn: true, category: { select: { nameAr: true, nameEn: true } } } } }, orderBy: [{ status: "desc" }, { dueDate: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.infoRequest.count({ where }),
    Promise.all(TABS.map((x) => db.infoRequest.count({ where: { AND: [requestWhere(me), x.where] } }))),
  ]);
  return (
    <>
      <PageHeader title={title} description={description} />
      <Tabs base={withParams(base, sp, { tab: undefined, page: undefined })} active={tab.key} tabs={TABS.map((x, i) => ({ key: x.key, label: t(...x.label), count: counts[i] }))} />
      <Card>
        {overdueOnly && (
          <p className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-danger-50 px-5 py-2.5 text-sm text-danger-700">
            {t("تُعرض الطلبات المتأخرة فقط.", "Showing overdue requests only.")}
            <Link href={withParams(base, sp, { overdue: undefined, page: undefined })} className="link text-xs">{t("إظهار الكل", "Show all")}</Link>
          </p>
        )}
        {rows.length === 0 ? (
          <EmptyState icon={<Inbox className="size-5" strokeWidth={1.6} aria-hidden />} title={tab.key === "open" ? t("لا توجد طلبات بانتظار الرد", "No requests awaiting a response") : t("لا توجد طلبات", "No requests")} />
        ) : (
          <Table>
            <THead><Th>{t("الشكوى", "Complaint")}</Th><Th>{t("الطلب", "Request")}</Th><Th>{t("تاريخ الطلب", "Requested")}</Th><Th>{t("موعد الرد", "Due")}</Th><Th>{t("الحالة", "Status")}</Th></THead>
            <tbody>
              {rows.map((r) => {
                const due = r.status === "OPEN" ? dueText(r.dueDate, new Date(), locale) : null;
                return (
                  <Tr key={r.id}>
                    <Td className="max-w-[260px]">
                      <Link href={`${base}/${r.id}`} className="ltr num text-xs font-semibold text-brand-700 hover:underline">{r.complaint.referenceNo}</Link>
                      <p dir="auto" className="line-clamp-1 text-sm text-ink-900">{subjectOf(r.complaint, locale)}</p>
                      <p className="text-2xs text-ink-500">{refName(r.complaint.category, locale)}</p>
                    </Td>
                    <Td className="max-w-[360px]"><Link href={`${base}/${r.id}`} dir="auto" className="line-clamp-2 text-sm text-ink-700 hover:text-brand-700">{r.question}</Link></Td>
                    <Td className="num whitespace-nowrap text-ink-600">{fmtDate(r.createdAt, locale)}</Td>
                    <Td className="whitespace-nowrap"><span className="num">{fmtDate(r.dueDate, locale)}</span>{due && <span className={due.overdue ? "block text-2xs font-semibold text-danger-600" : "block text-2xs text-ink-500"}>{due.text}</span>}</Td>
                    <Td className="whitespace-nowrap"><Badge tone={r.status === "ANSWERED" ? "success" : r.status === "CANCELLED" ? "neutral" : due?.overdue ? "danger" : "warning"}>{due?.overdue ? t("متأخر", "Overdue") : L.requestStatus(r.status)}</Badge></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} path={base} sp={sp} />
      </Card>
    </>
  );
}

/** One request with the complaint context the organisation needs — no beneficiary contact details (BR-PRV-01). */
export async function RequestDetail({ me, id, base, crumb, crumbHref }: { me: SessionUser; id: number; base: string; crumb: string; crumbHref?: string }) {
  const r = Number.isInteger(id) && id > 0
    ? await db.infoRequest.findFirst({
        where: { AND: [{ id }, requestWhere(me)] },
        include: {
          department: true, provider: true, requestedBy: { select: { fullName: true, fullNameEn: true } }, respondedBy: { select: { fullName: true, fullNameEn: true, jobTitle: true, jobTitleEn: true } }, attachments: { orderBy: { createdAt: "asc" } },
          complaint: { include: { provider: true, category: true, beneficiary: { select: { fullName: true, fullNameEn: true } }, attachments: { where: { context: "COMPLAINT" }, orderBy: { createdAt: "asc" } } } },
        },
      })
    : null;
  if (!r) notFound();
  const { locale } = await getPreferences();
  const t = translator(locale);
  const c = r.complaint;
  return (
    <>
      <PageHeader crumbs={[{ label: crumb, href: crumbHref ?? base }, { label: c.referenceNo }]} title={t(`طلب إفادة — ${c.referenceNo}`, `Response request — ${c.referenceNo}`)} description={<span dir="auto">{subjectOf(c, locale)}</span>} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <Section title={t("الطلب", "Request")}><RequestCard r={r} /></Section>
          {r.status === "OPEN" && (
            <Section title={t("الرد على الطلب", "Respond to the request")} description={t("يصل الرد إلى الباحث مباشرة. لا يمكن تعديل الرد بعد إرساله.", "Your response goes straight to the researcher. It cannot be edited once sent.")}>
              <RespondForm requestId={r.id} />
            </Section>
          )}
          {r.status === "CANCELLED" && <Alert tone="warning">{t("أُلغي هذا الطلب ولا يلزم الرد عليه.", "This request was cancelled. No response is needed.")}</Alert>}
        </div>
        <aside className="space-y-6">
          <Section title={t("ملخص الشكوى", "Complaint summary")}>
            <DescriptionList cols={2} items={[
              { label: t("الرقم المرجعي", "Reference"), value: <span className="ltr num">{c.referenceNo}</span> },
              { label: t("التصنيف", "Category"), value: refName(c.category, locale) },
              { label: t("مقدم الخدمة", "Service provider"), value: refName(c.provider, locale) },
              { label: t("تاريخ الواقعة", "Incident date"), value: <span className="num">{fmtDate(c.incidentDate, locale)}</span> },
              { label: t("المستفيد", "Beneficiary"), value: personName(c.beneficiary, locale) },
              { label: t("رقم البلاغ لدى مقدم الخدمة", "Provider reference number"), value: c.providerReference ? <span className="ltr num">{c.providerReference}</span> : "—" },
            ]} />
            <p className="mt-4 text-xs font-medium text-ink-500">{t("تفاصيل الشكوى", "Complaint details")}</p>
            <p dir="auto" className="mt-1 whitespace-pre-line text-sm leading-7 text-ink-800">{descriptionOf(c, locale)}</p>
            <p className="mt-4 mb-2 text-xs font-medium text-ink-500">{t("مستندات الشكوى", "Complaint documents")}</p>
            <AttachmentList compact items={c.attachments} />
            <p className="mt-4 text-2xs text-ink-400">{t("طلبه", "Requested by")} {personName(r.requestedBy, locale)} {t("في", "on")} <span className="num">{fmtDateTime(r.createdAt, locale)}</span>. {t("لا تُعرض بيانات التواصل والهوية الخاصة بالمستفيد.", "The beneficiary's contact and identity details are not shown.")}</p>
          </Section>
        </aside>
      </div>
    </>
  );
}

