import { ShieldAlert } from "lucide-react";
import { LinkButton } from "@/components/ui/Button";
import { getCurrentUser } from "@/server/auth/session";
import { ROLE_HOME } from "@/lib/constants";
import type { Metadata } from "next";
import { getTranslator } from "@/lib/preferences-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("غير مصرح", "Access denied") };
}

export default async function Forbidden() {
  const u = await getCurrentUser();
  const t = await getTranslator();
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-danger-50 text-danger-600"><ShieldAlert className="size-6" strokeWidth={1.6} aria-hidden /></div>
        <p className="num text-sm font-semibold text-danger-600">403</p>
        <h1 className="mt-1 text-2xl font-bold">{t("ليست لديك صلاحية الوصول", "You do not have access")}</h1>
        <p className="mt-2 text-sm text-ink-500">{t("هذه الصفحة غير متاحة لدورك في النظام. إذا كنت تعتقد أن هذا خطأ، تواصل مع مدير النظام.", "This page is not available to your role. If you think this is a mistake, contact the system administrator.")}</p>
        <LinkButton href={u ? ROLE_HOME[u.role] : "/login"} className="mt-6">{t("العودة إلى مساحة العمل", "Back to my workspace")}</LinkButton>
      </div>
    </main>
  );
}
