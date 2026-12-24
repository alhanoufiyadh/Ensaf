import { isDemo, isHosted } from "@/lib/demo";
import { hasJudgePass } from "@/server/auth/judge";
import { getTranslator } from "@/lib/preferences-server";
import type { Metadata } from "next";
import { withSectorReturn } from "@/lib/complaint-sector";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { Alert } from "@/components/ui/States";
import { OtpVerifyForm, OtpRequestForm } from "../OtpForms";
import { MessageSquareText } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslator();
  return { title: translate("إدخال رمز التحقق", "Enter verification code") };
}
export const dynamic = "force-dynamic";

const mask = (m: string) => `${m.slice(0, 3)}••••${m.slice(-3)}`;

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const translate = await getTranslator();
  const mobile = (await cookies()).get("ensaf_otp_mobile")?.value;
  if (!mobile) redirect(withSectorReturn("/login/otp", next));
  // DEMO ONLY: show the simulated SMS so the flow can be demonstrated without a real gateway.
  // On the hosted copy the simulated code is shown only to a judging-committee session; everyone else gets no code (nothing is delivered).
  const showCode = isDemo() || (isHosted() && (await hasJudgePass()));
  const demo =
    showCode
      ? await db.simulatedMessage.findFirst({ where: { channel: "SMS", recipient: mobile, createdAt: { gt: new Date(Date.now() - 6 * 60000) }, body: { contains: "رمز التحقق" /* i18n-ignore: matches the stored SMS text */ } }, orderBy: { createdAt: "desc" } })
      : null;
  const code = demo?.body.match(/\d{6}/)?.[0];
  return (
    <>
      <h1 className="text-2xl font-bold text-ink-900">{translate("أدخل رمز التحقق", "Enter your verification code")}</h1>
      <p className="mb-6 mt-1.5 text-sm text-ink-500">
        {translate("إذا كان الرقم ", "If ")}<span className="ltr font-medium text-ink-800">{mask(mobile)}</span>{translate(" مسجلاً لدينا، فقد أرسلنا إليه رمز تحقق من 6 أرقام.", " is registered, we have sent it a six-digit verification code.")}
      </p>
      {showCode && (
        <div className="mb-5 rounded-md border border-dashed border-sand-400 bg-sand-50 px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-sand-600">
            <MessageSquareText className="size-4" /> {translate("بيئة تجريبية — رسالة نصية محاكاة", "Demo — simulated text message")}
          </p>
          {code ? (
            <p className="mt-1.5 text-sm text-ink-800">
              {translate("رمز التحقق هو ", "Verification code: ")}<span className="ltr num mx-1 font-bold tracking-widest text-ink-900">{code}</span>
            </p>
          ) : (
            <p className="mt-1.5 text-sm text-ink-700">{translate("لا توجد رسالة لهذا الرقم (قد يكون غير مسجل).", "No message was found for this number. It may be unregistered.")}</p>
          )}
          <p className="mt-1 text-xs text-ink-500">{translate("في التشغيل الفعلي تُرسل الرسالة عبر بوابة رسائل نصية ولا تظهر هنا.", "In a live system, this message is sent by SMS.")}</p>
        </div>
      )}
      <OtpVerifyForm next={next} />
      <details className="mt-6 text-sm">
        <summary className="cursor-pointer text-ink-500 hover:text-ink-800">{translate("لم يصلك الرمز؟ إعادة الإرسال", "Didn’t get a code? Resend")}</summary>
        <div className="mt-3">
          <Alert tone="info" className="mb-3">{translate("يمكن طلب رمز جديد بعد 60 ثانية من الطلب السابق.", "You can request a new code 60 seconds after the previous request.")}</Alert>
          <OtpRequestForm next={next} submitLabel={translate("إعادة إرسال الرمز", "Resend code")} />
        </div>
      </details>
    </>
  );
}
