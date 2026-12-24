import type { Metadata } from "next";
import { requireRole } from "@/server/auth/guards";
import { RequestDetail } from "@/components/complaint/Requests";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("طلب إفادة", "Response request") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("PROVIDER_REP");
  const t = translator((await getPreferences()).locale);
  return <RequestDetail me={me} id={Number((await params).id)} base="/provider/requests" crumb={t("طلبات الإفادة", "Response requests")} />;
}
