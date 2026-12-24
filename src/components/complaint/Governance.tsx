import { CheckCircle2, ShieldAlert, UserX } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { LinkButton } from "@/components/ui/Button";
import { Section } from "@/components/complaint/Panels";
import { DeclarationForms } from "@/components/complaint/DeclarationForms";
import { translator } from "@/lib/preferences";
import { personName } from "@/lib/i18n/labels";
import type { committeeState } from "@/server/services/committee";

type Locale = "ar" | "en";

/** Shown instead of the case until the member declares no conflict, and to a recused member. Only the reference, provider and category are shown, which is what a conflict check needs. */
export function DeclarationGate({ complaintId, referenceNo, providerName, categoryName, recused, locale }: { complaintId: number; referenceNo: string; providerName: string; categoryName: string; recused: boolean; locale: Locale }) {
  const t = translator(locale);
  return (
    <>
      <PageHeader crumbs={[{ label: t("قائمة اللجنة", "Committee queue"), href: "/committee" }, { label: referenceNo }]} title={recused ? t("تنحّيت عن هذه الشكوى", "You recused yourself from this complaint") : t("إقرار عدم تعارض المصالح", "Conflict-of-interest declaration")} />
      <Card className="max-w-2xl" ><CardBody className="space-y-4" >
        <p className="flex items-center gap-2 text-sm font-semibold text-ink-900" data-testid="declaration-gate">{recused ? <UserX className="size-4 text-ink-500" aria-hidden /> : <ShieldAlert className="size-4 text-warning-700" aria-hidden />}<span className="ltr num">{referenceNo}</span><span className="font-normal text-ink-600">· {providerName} · {categoryName}</span></p>
        {recused ? (
          <>
            <p className="text-sm leading-6 text-ink-700">{t("لا تُعرض عليك تفاصيل هذه الشكوى ولا يمكنك التصويت عليها أو إصدار قرارها.", "The details of this complaint are not shown to you, and you cannot vote on it or issue its decision.")}</p>
            <LinkButton href="/committee" variant="secondary">{t("العودة إلى القائمة", "Back to the queue")}</LinkButton>
          </>
        ) : (
          <>
            <p className="text-sm leading-6 text-ink-700">{t("لا تُعرض تفاصيل الشكوى قبل الإقرار. تحقق من مقدّم الخدمة والتصنيف أعلاه ثم اختر أحد الخيارين.", "Case details are not shown before you declare. Check the provider and category above, then choose one of the options.")}</p>
            <DeclarationForms complaintId={complaintId} />
          </>
        )}
        <p className="text-2xs text-ink-500">{t("قاعدة تدريبية في المنصة وليست إجراءً نظامياً رسمياً.", "A training rule of this platform, not an official regulatory procedure.")}</p>
      </CardBody></Card>
    </>
  );
}

type Gov = Awaited<ReturnType<typeof committeeState>>;

/** Voting conditions at a glance, with the rules the server enforces. */
export function GovernancePanel({ complaintId, gov, meStatus, reviewing, locale }: { complaintId: number; gov: Gov; meStatus: string | null; reviewing: boolean; locale: Locale }) {
  const t = translator(locale);
  const s = gov.state;
  const tone = s.state === "ready" ? "text-success-700" : "text-warning-700";
  return (
    <Section id="governance" title={t("شروط التصويت والقرار", "Voting and decision conditions")} description={t("قواعد تدريبية يطبّقها الخادم.", "Training rules enforced by the server.")}>
      <p data-testid="voting-state" data-state={s.state} className={`flex items-start gap-2 text-sm font-medium ${tone}`}><CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />{t(s.reason[0], s.reason[1])}</p>
      <ul className="mt-3 space-y-1 text-xs text-ink-600">
        <li>{t(`النصاب التدريبي: ${gov.quorum} أصوات من أعضاء غير متنحّين (يضبطه المسؤول).`, `Training quorum: ${gov.quorum} votes from non-recused members (set by the administrator).`)}</li>
        <li>{t("الأغلبية: أكثر من نصف الأصوات لنتيجة واحدة. التعادل أو غياب الأغلبية يمنع القرار.", "Majority: more than half of the votes for one outcome. A tie or no majority blocks the decision.")}</li>
        <li>{t("يجب أن يطابق القرار نتيجة الأغلبية، ولا يُصدره متنحٍّ.", "The decision must match the majority outcome and cannot be issued by a recused member.")}</li>
      </ul>
      <ul className="mt-3 space-y-1 text-sm">
        {gov.members.map((m) => {
          const st = gov.statusOf(m.id);
          const voted = gov.counted.some((v) => v.memberId === m.id);
          return (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{personName(m, locale)}</span>
              <span className="text-xs text-ink-600">{st === "RECUSED" ? t("متنحٍّ", "Recused") : st === "CLEAR" ? (voted ? t("أقرّ وصوّت", "Declared, voted") : t("أقرّ، لم يصوّت", "Declared, not voted")) : t("لم يُقرّ بعد", "Not declared yet")}</span>
            </li>
          );
        })}
      </ul>
      {reviewing && meStatus === "CLEAR" && <div className="mt-4 border-t border-line pt-4"><DeclarationForms complaintId={complaintId} canClear={false} /></div>}
    </Section>
  );
}
