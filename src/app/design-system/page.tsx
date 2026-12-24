import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, FileStack, Inbox, Plus } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Badge, StatusBadge, OverdueBadge } from "@/components/ui/Badge";
import { Card, CardBody, CardHeader, DescriptionList } from "@/components/ui/Card";
import { Alert, EmptyState, Skeleton, Spinner } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { Table, THead, Th, Tr, Td } from "@/components/ui/Table";
import { SelectField, TextField, TextareaField, CheckboxField } from "@/components/ui/Form";
import { BarList } from "@/components/charts/BarList";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { Journey } from "@/components/complaint/Journey";
import { STATUSES } from "@/server/workflow/transitions";

export const metadata: Metadata = { title: "نظام التصميم" };

const SWATCHES = [
  { group: "العلامة (brand)", items: ["50", "100", "200", "300", "500", "600", "700", "800", "900", "950"].map((s) => ({ name: `brand-${s}`, var: `--color-brand-${s}` })) },
  { group: "المحايدة (ink)", items: ["300", "400", "500", "600", "700", "800", "900"].map((s) => ({ name: `ink-${s}`, var: `--color-ink-${s}` })) },
  { group: "السطوح", items: [{ name: "canvas", var: "--color-canvas" }, { name: "surface", var: "--color-surface" }, { name: "subtle", var: "--color-subtle" }, { name: "line", var: "--color-line" }, { name: "line-strong", var: "--color-line-strong" }] },
  { group: "الدلالات", items: ["info-600", "warning-600", "danger-600", "progress-600", "info-50", "warning-50", "danger-50", "progress-50"].map((s) => ({ name: s, var: `--color-${s}` })) },
];

function Block({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className="text-lg font-bold">{title}</h2>
      {note && <p className="mt-1 max-w-3xl text-sm text-ink-500">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function DesignSystem() {
  if (process.env.NODE_ENV === "production") notFound();
  const h = (d: number) => new Date(Date.now() - d * 86400000);
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/"><Logo /></Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-brand-700"><ArrowRight className="size-4" /> الرئيسية</Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-5 py-10">
        <p className="eyebrow">مرجع الواجهة</p>
        <h1 className="mt-2 text-3xl font-bold">نظام تصميم إنصاف</h1>
        <p className="mt-3 max-w-3xl leading-8 text-ink-600">
          المكونات والرموز المستخدمة في جميع شاشات المنصة. الواجهة عربية من اليمين إلى اليسار، بخط IBM Plex Sans Arabic، وألوان هادئة توحي بالحياد والثقة دون محاكاة هوية أي جهة حقيقية. الأرقام لاتينية لسهولة القراءة والبحث.
        </p>

        <Block title="المبادئ">
          <ul className="grid gap-4 text-sm leading-7 text-ink-700 md:grid-cols-3">
            <li className="border-s-2 border-brand-700 ps-4"><b className="block text-ink-900">الوضوح قبل الزخرفة</b>كل شاشة تجيب: أين الشكوى الآن؟ ما المطلوب مني؟ ما الخطوة التالية؟</li>
            <li className="border-s-2 border-brand-700 ps-4"><b className="block text-ink-900">الحالة لا تعتمد على اللون وحده</b>الشارات تحمل نصاً ونقطة، والتأخر يُكتب صراحة بجانب اللون.</li>
            <li className="border-s-2 border-brand-700 ps-4"><b className="block text-ink-900">لا إجراء بلا تأكيد أو أثر</b>الإجراءات غير القابلة للتراجع تمر بنافذة تأكيد، وكل إجراء يظهر في السجل.</li>
          </ul>
        </Block>

        <Block title="الألوان" note="الأخضر الداكن brand-700 هو اللون الأساسي للإجراءات. الأحمر محجوز للأخطاء والتأخر، والكهرماني للتنبيه.">
          <div className="space-y-6">
            {SWATCHES.map((g) => (
              <div key={g.group}>
                <p className="mb-2 text-xs font-semibold text-ink-500">{g.group}</p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-10">
                  {g.items.map((s) => (
                    <div key={s.name}>
                      <div className="h-12 rounded-md border border-line" style={{ background: `var(${s.var})` }} />
                      <p className="ltr mt-1 text-left text-2xs text-ink-500">{s.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Block>

        <Block title="الطباعة" note="مقياس محدود: عنوان الصفحة 24، عنوان القسم 18، النص 14، التفاصيل 12–11.">
          <div className="space-y-3">
            <p className="text-3xl font-bold">عنوان رئيسي — 30 عريض</p>
            <p className="text-2xl font-bold">عنوان الصفحة — 24 عريض</p>
            <p className="text-lg font-bold">عنوان القسم — 18 عريض</p>
            <p className="text-sm leading-7">نص أساسي — 14. تُعرض تفاصيل الشكوى بسطور مريحة للقراءة الطويلة.</p>
            <p className="text-xs text-ink-500">نص مساعد — 12، للتلميحات والتواريخ.</p>
            <p className="ltr num text-left text-sm font-semibold">ENS-2026-000001 · DEC-2026-0001 · 0551234567</p>
          </div>
        </Block>

        <Block title="الأزرار">
          <div className="flex flex-wrap items-center gap-3">
            <Button>إجراء أساسي</Button>
            <Button variant="secondary">ثانوي</Button>
            <Button variant="ghost">نصي</Button>
            <Button variant="subtle">هادئ</Button>
            <Button variant="danger">خطر</Button>
            <Button icon={<Plus className="size-4" />}>مع أيقونة</Button>
            <Button size="sm">صغير</Button>
            <Button size="lg">كبير</Button>
            <Button disabled>معطّل</Button>
            <span className="inline-flex items-center gap-2 text-sm text-ink-500"><Spinner /> جارٍ الحفظ…</span>
          </div>
        </Block>

        <Block title="شارات الحالة" note="لكل حالة من حالات الشكوى الاثنتي عشرة شارة بنص ولون ثابتين. المستفيد يرى صياغة مبسطة لبعض الحالات الداخلية.">
          <div className="flex flex-wrap gap-2">{STATUSES.map((s) => <StatusBadge key={s} status={s} />)}<OverdueBadge /></div>
          <div className="mt-4 flex flex-wrap gap-2">{(["neutral", "info", "warning", "progress", "success", "danger", "brand"] as const).map((t) => <Badge key={t} tone={t}>{t}</Badge>)}</div>
        </Block>

        <Block title="رحلة الشكوى" note="ست مراحل مفهومة للمستفيد، مع التاريخ الفعلي لكل مرحلة مكتملة، ووصف الحالة الحالية والخطوة التالية.">
          <Card><CardBody>
            <Journey status="UNDER_INVESTIGATION" submittedAt={h(9)} history={[{ toStatus: "SUBMITTED", createdAt: h(9) }, { toStatus: "UNDER_REVIEW", createdAt: h(8) }, { toStatus: "ASSIGNED", createdAt: h(7) }, { toStatus: "UNDER_INVESTIGATION", createdAt: h(6) }]} publicView />
          </CardBody></Card>
        </Block>

        <Block title="حقول النماذج" note="التسمية فوق الحقل دائماً، والعلامة * للإلزامي، والخطأ يظهر تحت الحقل بنص واضح ويُربط به لقارئ الشاشة.">
          <div className="grid gap-5 md:grid-cols-2">
            <TextField name="ds1" label="عنوان الشكوى" required hint="جملة قصيرة تلخص المشكلة." />
            <SelectField name="ds2" label="التصنيف" options={[{ value: 1, label: "الفوترة والرسوم" }, { value: 2, label: "جودة الخدمة" }]} />
            <TextField name="ds3" label="رقم الجوال" ltr placeholder="05XXXXXXXX" />
            <TextareaField name="ds4" label="ملاحظة" rows={2} />
            <CheckboxField name="ds5" label="أقر بصحة المعلومات" />
          </div>
        </Block>

        <Block title="التنبيهات والحالات الفارغة">
          <div className="grid gap-3 md:grid-cols-2">
            <Alert tone="info" title="معلومة">يُشترط التواصل مع مقدم الخدمة أولاً.</Alert>
            <Alert tone="success">تم إرسال الرد بنجاح.</Alert>
            <Alert tone="warning">أعادت اللجنة الشكوى لاستكمال الدراسة.</Alert>
            <Alert tone="danger">يرجى تصحيح الحقول المشار إليها.</Alert>
          </div>
          <Card className="mt-4"><EmptyState icon={<Inbox className="size-5" strokeWidth={1.6} />} title="لا توجد طلبات بانتظار الرد" description="ستظهر هنا الطلبات الجديدة فور إرسالها." /></Card>
          <div className="mt-4 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
        </Block>

        <Block title="البطاقات والجداول">
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard label="إجمالي الشكاوى" value="36" hint="29 مفتوحة · 7 مغلقة" icon={<FileStack className="size-5" />} />
            <StatCard label="طلبات متأخرة" value="3" emphasis="danger" icon={<Inbox className="size-5" />} />
            <Card><CardHeader title="بطاقة بيانات" /><CardBody><DescriptionList items={[{ label: "مقدم الخدمة", value: "شركة سحاب للاتصالات" }, { label: "التصنيف", value: "الفوترة" }]} /></CardBody></Card>
          </div>
          <Card className="mt-4">
            <Table>
              <THead><Th>الرقم المرجعي</Th><Th>الموضوع</Th><Th>الحالة</Th></THead>
              <tbody>
                <Tr><Td className="ltr num font-semibold text-brand-700">ENS-2026-000012</Td><Td>خصم مبلغ اشتراك مرتين</Td><Td><StatusBadge status="AWAITING_CLARIFICATION" /></Td></Tr>
                <Tr><Td className="ltr num font-semibold text-brand-700">ENS-2026-000013</Td><Td>تغيير شروط الباقة</Td><Td><span className="inline-flex gap-1.5"><StatusBadge status="PENDING_IMPLEMENTATION" /><OverdueBadge /></span></Td></Tr>
              </tbody>
            </Table>
          </Card>
        </Block>

        <Block title="الرسوم البيانية" note="سلسلة واحدة لكل رسم، بلون العلامة، مع قيمة مكتوبة لكل عمود وتلميح عند التمرير وجدول بديل لقارئ الشاشة. لا محاور مزدوجة.">
          <div className="grid gap-4 md:grid-cols-2">
            <Card><CardBody><BarList data={[{ label: "الفوترة والرسوم", value: 12 }, { label: "انقطاع الخدمة", value: 8 }, { label: "جودة الخدمة", value: 6 }]} /></CardBody></Card>
            <Card><CardBody><ColumnChart caption="مثال: الشكاوى شهرياً" data={[{ label: "يوليو", value: 3 }, { label: "أغسطس", value: 5 }, { label: "سبتمبر", value: 4 }, { label: "أكتوبر", value: 7 }, { label: "نوفمبر", value: 9 }, { label: "ديسمبر", value: 8 }]} /></CardBody></Card>
          </div>
        </Block>

        <p className="border-t border-line pt-6 text-xs text-ink-500">إنصاف مشروع تدريبي لجهة افتراضية، ولا يمثل أي جهة حكومية. البيانات في هذه الصفحة أمثلة للعرض.</p>
      </main>
    </div>
  );
}
