import { getTranslator } from "@/lib/preferences-server";
import type { Metadata } from "next";
import { withSectorReturn } from "@/lib/complaint-sector";
import Link from "next/link";
import { AuthMethodTabs } from "../../AuthTabs";
import { OtpRequestForm } from "./OtpForms";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslator();
  return { title: translate("الدخول برمز التحقق", "Sign in with a code") };
}

export default async function OtpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const translate = await getTranslator();
  return (
    <>
      <h1 className="text-2xl font-bold text-ink-900">{translate("تسجيل الدخول", "Sign in")}</h1>
      <p className="mb-6 mt-1.5 text-sm text-ink-500">{translate("اختر إحدى طريقتي الدخول المتاحتين.", "Choose one of the two sign-in methods.")}</p>
      <AuthMethodTabs active="otp" next={next} />
      <OtpRequestForm next={next} />
      <p className="mt-6 text-center text-sm text-ink-500">
        {translate("ليس لديك حساب؟", "Don’t have an account?")} <Link href={withSectorReturn("/register", next)} className="link">{translate("سجّل كمستفيد", "Register as a beneficiary")}</Link>
      </p>
    </>
  );
}
