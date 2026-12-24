import type { Metadata } from "next";
import { Mail, MessageSquare } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { Alert, EmptyState } from "@/components/ui/States";
import { Table, THead, Th, Tr, Td, Pagination } from "@/components/ui/Table";
import { fmtDateTime } from "@/lib/format";
import { sp1, type SP } from "@/lib/url";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الرسائل المحاكاة", "Simulated messages") };
}
const SIZE = 25;

export default async function Outbox({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("ADMIN");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const sp = await searchParams;
  const tab = ["SMS", "EMAIL"].includes(sp1(sp, "tab") ?? "") ? sp1(sp, "tab")! : "all";
  const page = Math.max(1, Number(sp1(sp, "page") ?? 1) || 1);
  const where = tab === "all" ? {} : { channel: tab };
  const [rows, total, sms, email] = await Promise.all([
    db.simulatedMessage.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * SIZE, take: SIZE }),
    db.simulatedMessage.count({ where }),
    db.simulatedMessage.count({ where: { channel: "SMS" } }),
    db.simulatedMessage.count({ where: { channel: "EMAIL" } }),
  ]);
  return (
    <>
      <PageHeader title={t("الرسائل المحاكاة", "Simulated messages")} description={t("صندوق صادر لرسائل SMS والبريد الإلكتروني. الإرسال محاكى ولا تُرسل أي رسالة فعلياً.", "Outbox for SMS and email. Sending is simulated: no message actually leaves the platform.")} />
      <Alert tone="info" className="mb-5">{t("التكامل مع بوابات الرسائل خارج نطاق النموذج التجريبي. تُحفظ الرسائل هنا لإثبات أن المنصة تولّدها في اللحظة الصحيحة وبالمحتوى الصحيح.", "Integration with messaging gateways is outside the prototype's scope. Messages are stored here to show the platform generates them at the right moment with the right content. Message text is in Arabic, the beneficiaries' language.")}</Alert>
      <Tabs base="/admin/outbox" active={tab} tabs={[{ key: "all", label: t("الكل", "All"), count: sms + email }, { key: "SMS", label: t("رسائل نصية", "Text messages"), count: sms }, { key: "EMAIL", label: t("بريد إلكتروني", "Email"), count: email }]} />
      <Card>
        {rows.length === 0 ? <EmptyState title={t("لا توجد رسائل", "No messages")} /> : (
          <Table>
            <THead><Th>{t("القناة", "Channel")}</Th><Th>{t("المستلم", "Recipient")}</Th><Th>{t("الرسالة", "Message")}</Th><Th>{t("الوقت", "Time")}</Th></THead>
            <tbody>
              {rows.map((m) => (
                <Tr key={m.id}>
                  <Td className="whitespace-nowrap">{m.channel === "SMS" ? <span className="inline-flex items-center gap-1.5 text-ink-700"><MessageSquare className="size-4" aria-hidden />SMS{/* i18n-ignore: channel name */}</span> : <span className="inline-flex items-center gap-1.5 text-ink-700"><Mail className="size-4" aria-hidden />{t("بريد", "Email")}</span>}</Td>
                  <Td className="ltr num whitespace-nowrap text-ink-700">{m.recipient}</Td>
                  <Td className="max-w-[560px]">{m.subject && <p dir="auto" className="font-medium text-ink-900">{m.subject}</p>}<p dir="auto" className="text-sm text-ink-600">{/رمز التحقق/.test(m.body) ? m.body.replace(/\d{6}/, "••••••") : m.body}</p></Td>
                  <Td className="num whitespace-nowrap text-xs text-ink-500">{fmtDateTime(m.createdAt, locale)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={SIZE} total={total} path="/admin/outbox" sp={sp} />
      </Card>
    </>
  );
}
