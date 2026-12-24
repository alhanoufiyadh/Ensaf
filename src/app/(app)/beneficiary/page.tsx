import Link from "next/link";
import type { Metadata } from "next";
import { AlertCircle, ArrowLeft, ArrowRight, Check, ChevronDown, Clock, FilePlus2 } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { LinkButton } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge } from "@/components/ui/Badge";
import { DeadlineBadge } from "@/components/ui/DeadlineBadge";
import { EmptyState } from "@/components/ui/States";
import { NEXT_STEP } from "@/components/complaint/BeneficiaryProgress";
import { beneficiaryStatus } from "@/lib/beneficiary-status";
import { beneficiaryStage } from "@/lib/beneficiary-progress";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { getPreferences } from "@/lib/preferences-server";
import { translator, type Locale } from "@/lib/preferences";
import { refName, subjectOf, personName } from "@/lib/i18n/labels";
import type { Status } from "@/server/workflow/transitions";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("الرئيسية", "Home") };
}

const FINAL = ["CLOSED", "REJECTED"];

export default async function BeneficiaryHome() {
  const me = await requireRole("BENEFICIARY");
  const { locale } = await getPreferences();
  const t = translator(locale);
  const complaints = await db.complaint.findMany({
    where: { beneficiaryId: me.id },
    include: {
      provider: { select: { nameAr: true, nameEn: true } },
      infoRequests: { where: { status: "OPEN" }, select: { id: true, dueDate: true, targetType: true }, orderBy: { dueDate: "asc" } },
      history: { where: { isPublic: true }, orderBy: { createdAt: "asc" }, select: { toStatus: true, createdAt: true } },
      satisfaction: { select: { complaintId: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  const active = complaints.filter((c) => !FINAL.includes(c.status));
  const past = complaints.filter((c) => FINAL.includes(c.status));
  const needsAction = active.filter((c) => c.infoRequests.some((r) => r.targetType === "BENEFICIARY")).length;
  const Forward = locale === "ar" ? ArrowLeft : ArrowRight;
  const first = personName(me, locale).split(" ")[0];

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">{t("مرحبًا", "Hello,")} <bdi>{first}</bdi></h1>
          <p className="mt-2 text-base text-ink-600">
            {complaints.length === 0
              ? t("هنا تتابع شكاواك من التقديم حتى الإغلاق.", "This is where you follow your complaints from start to finish.")
              : needsAction > 0
                ? t(needsAction === 1 ? "لديك شكوى تحتاج إلى ردّك." : `لديك ${needsAction} شكاوى تحتاج إلى ردّك.`, needsAction === 1 ? "One complaint needs your reply." : `${needsAction} complaints need your reply.`)
                : t(`لديك ${active.length} من الشكاوى النشطة و${past.length} منتهية.`, `You have ${active.length} active and ${past.length} finished ${past.length === 1 ? "complaint" : "complaints"}.`)}
          </p>
        </div>
        <LinkButton href="/beneficiary/complaints/new" size="lg" icon={<FilePlus2 className="size-5" aria-hidden />}>{t("تقديم شكوى", "Submit a complaint")}</LinkButton>
      </header>

      {complaints.length === 0 ? (
        <div className="card">
          <EmptyState
            title={t("لم تقدّم أي شكوى بعد", "You haven't submitted a complaint yet")}
            description={t("إذا تواصلت مع مقدم الخدمة ولم تُحل مشكلتك، قدّم شكوى وسنتابعها معك حتى النهاية.", "If you contacted the provider and the problem wasn't solved, submit a complaint and we'll follow it with you to the end.")}
            action={<LinkButton href="/beneficiary/complaints/new">{t("تقديم شكوى", "Submit a complaint")}</LinkButton>}
          />
        </div>
      ) : (
        <>
          <h2 className="mb-1 text-lg font-semibold text-ink-900">{t("شكاواك النشطة", "Your active complaints")}</h2>
          <p className="mb-3 text-sm text-ink-600">{t("التواريخ التقديرية مستهدفات تدريبية وليست مواعيد نظامية.", "Estimated dates are training targets, not official deadlines.")}</p>
          {active.length === 0 ? (
            <p className="card px-5 py-6 text-base text-ink-600">{t("لا توجد شكاوى نشطة الآن.", "You have no active complaints right now.")}</p>
          ) : (
            <ul className="grid gap-4 xl:grid-cols-2">
              {active.map((c) => {
                const request = c.infoRequests.find((r) => r.targetType === "BENEFICIARY");
                const st = beneficiaryStatus(c);
                const who = { you: t("أنت", "You"), provider: t("مقدم الخدمة", "The service provider"), department: t("إدارة معنية", "A relevant department"), staff: t("فريق إنصاف", "The Ensaf team"), none: "" }[st.waitingOn];
                return (
                  <li key={c.id} className={cn("card flex flex-col overflow-hidden", request && "ring-2 ring-warning-600/40")}>
                    {request && (
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-warning-50 px-5 py-3">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-warning-700">
                          <AlertCircle className="size-4 shrink-0" aria-hidden />
                          {t("مطلوب منك معلومات إضافية", "We need more information from you")}
                          <DeadlineBadge dueDate={request.dueDate} />
                        </p>
                        <LinkButton href={`/beneficiary/complaints/${c.id}#request-${request.id}`} size="sm">{t("أرسل المعلومات", "Send the information")}</LinkButton>
                      </div>
                    )}
                    <div className="flex flex-1 flex-col px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5">
                          <bdi dir="ltr" className="num text-sm font-semibold text-brand-700">{c.referenceNo}</bdi>
                          <CopyButton value={c.referenceNo} />
                        </span>
                        <StatusBadge status={c.status} publicView />
                      </div>
                      <h3 dir="auto" className="mt-2 line-clamp-2 min-h-[3.25rem] text-lg font-semibold leading-snug text-ink-900">
                        <Link href={`/beneficiary/complaints/${c.id}`} className="hover:text-brand-700 hover:underline">{subjectOf(c, locale)}</Link>
                      </h3>
                      <p className="mt-0.5 truncate text-sm text-ink-600">{refName(c.provider, locale)}</p>
                      <MiniTracker status={c.status as Status} locale={locale} />
                      <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <dt className="sr-only">{t("بانتظار", "Waiting on")}</dt>
                          <dd>{st.waitingOn === "you"
                            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-2.5 py-1 text-xs font-semibold text-warning-700"><AlertCircle className="size-3.5" aria-hidden />{t("الإجراء مطلوب منك", "Action needed from you")}</span>
                            : st.waitingOn === "none" ? null
                            : <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-900/[0.06] px-2.5 py-1 text-xs font-semibold text-ink-700"><Clock className="size-3.5" aria-hidden />{t(`لا يلزمك فعل شيء — بانتظار: ${who}`, `Nothing needed from you — waiting on: ${who}`)}</span>}</dd>
                        </div>
                        <div><dt className="text-xs text-ink-600">{t("آخر تحديث", "Last update")}</dt><dd className="num font-medium text-ink-900">{fmtDate(st.lastUpdate, locale)}</dd></div>
                        {st.estimate && <div><dt className="text-xs text-ink-600">{t("التاريخ التقديري للإنجاز", "Estimated resolution")}</dt><dd className="num font-medium text-ink-900">{fmtDate(st.estimate, locale)}{st.late && <span className="ms-1.5 text-xs font-normal text-warning-700">{t("(تأخرت المرحلة الحالية)", "(current step is running late)")}</span>}</dd></div>}
                      </dl>
                      <p className="mt-3 rounded-md bg-ink-900/[0.03] px-3 py-2.5 text-base leading-relaxed text-ink-800">
                        <span className="font-semibold">{t("ماذا بعد؟ ", "What happens next? ")}</span>
                        {t(...NEXT_STEP[c.status as Status])}
                      </p>
                      <Link href={`/beneficiary/complaints/${c.id}`} className="mt-auto inline-flex min-h-10 items-center gap-1.5 pt-3 text-sm font-semibold text-brand-700 hover:underline">
                        {t("تفاصيل الشكوى", "Complaint details")} <Forward className="size-4" aria-hidden />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {past.length > 0 && (
            <details className="group mt-8 rounded-lg border border-line bg-surface">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold text-ink-900 hover:bg-ink-900/[0.03]">
                <span>{t(`الشكاوى المنتهية (${past.length})`, `Finished complaints (${past.length})`)}</span>
                <ChevronDown className="size-5 text-ink-500 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="divide-y divide-line border-t border-line">
                {past.map((c) => (
                  <li key={c.id}>
                    <Link href={`/beneficiary/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 hover:bg-ink-900/[0.03]">
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="ltr num text-sm font-semibold text-brand-700">{c.referenceNo}</span>
                          <StatusBadge status={c.status} publicView />
                        </span>
                        <span dir="auto" className="mt-1 block text-sm text-ink-900">{subjectOf(c, locale)}</span>
                      </span>
                      <span className="text-xs text-ink-600">
                        {c.closedAt && <>{t("أُغلقت في", "Closed on")} <span className="num">{fmtDate(c.closedAt, locale)}</span></>}
                        {c.status === "CLOSED" && !c.satisfaction && <span className="ms-2 font-semibold text-brand-700">{t("قيّم الخدمة", "Rate the service")}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line px-5 py-3 text-sm">
                <Link href="/beneficiary/complaints?tab=all" className="link inline-flex min-h-6 items-center">{t("كل الشكاوى مع البحث", "All complaints, with search")}</Link>
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}

/** Four plain stages; the current one is named for screen readers. */
function MiniTracker({ status, locale }: { status: Status; locale: Locale }) {
  const t = translator(locale);
  const stages = [t("التقديم", "Submitted"), t("الدراسة", "Review"), t("القرار والتنفيذ", "Decision"), t("الإغلاق", "Closed")];
  const current = beneficiaryStage[status];
  // Done: filled with a tick. Current: ringed, bold, marked "Now". Upcoming: hollow and grey.
  return (
    <ol aria-label={t("مراحل الشكوى", "Complaint stages")} className="relative mt-4 grid grid-cols-4">
      {stages.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={label} aria-current={now ? "step" : undefined} className="relative flex min-w-0 flex-col items-center text-center">
            {i > 0 && <span aria-hidden className={cn("absolute top-3 h-0.5 w-full -translate-y-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2 ltr:left-0 rtl:right-0", i <= current ? "bg-brand-600" : "bg-ink-900/10")} />}
            <span aria-hidden className={cn("relative z-10 grid size-6 place-items-center rounded-full",
              done ? "bg-brand-700 text-white" : now ? "bg-surface ring-[3px] ring-brand-600" : "border-2 border-ink-900/15 bg-surface")}>
              {done ? <Check className="size-3.5" strokeWidth={3} /> : now ? <span className="size-2 rounded-full bg-brand-600" /> : null}
            </span>
            <span className={cn("mt-1.5 max-w-full truncate text-xs sm:text-sm", now ? "font-semibold text-brand-800" : done ? "text-ink-700" : "text-ink-500")}>{label}</span>
            {now && <span className="mt-0.5 text-2xs font-semibold text-brand-700">{t("الآن", "Now")}</span>}
            {now && <span className="sr-only"> {t("(المرحلة الحالية)", "(current stage)")}</span>}
            {done && <span className="sr-only"> {t("(مكتملة)", "(completed)")}</span>}
          </li>
        );
      })}
    </ol>
  );
}
