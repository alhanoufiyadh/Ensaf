import { getTranslator } from "@/lib/preferences-server";
import { withSectorReturn } from "@/lib/complaint-sector";
import Link from "next/link";
import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslator();
  return { title: translate("تسجيل مستفيد جديد", "Beneficiary registration") };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const translate = await getTranslator();
  return (
    <>
      <h1 className="text-2xl font-bold text-ink-900">{translate("إنشاء حساب مستفيد", "Create a beneficiary account")}</h1>
      <p className="mb-6 mt-1.5 text-sm text-ink-500">{translate("متاح للمواطنين والمقيمين والزوار لتقديم الشكاوى ضد مقدمي الخدمات.", "Citizens, residents, and visitors can register to submit complaints about service providers.")}</p>
      <RegisterForm next={next} />
      <p className="mt-6 text-center text-sm text-ink-500">{translate("لديك حساب؟", "Already have an account?")}{" "}<Link href={withSectorReturn("/login", next)} className="link">{translate("سجّل الدخول", "Sign in")}</Link>
      </p>
    </>
  );
}
