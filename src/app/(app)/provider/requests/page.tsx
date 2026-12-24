import type { Metadata } from "next";
import { requireRole } from "@/server/auth/guards";
import { RequestsInbox } from "@/components/complaint/Requests";
import type { SP } from "@/lib/url";
import { getPreferences } from "@/lib/preferences-server";
import { translator } from "@/lib/preferences";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getPreferences();
  return { title: translator(locale)("طلبات الإفادة", "Response requests") };
}

export default async function ProviderRequests({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("PROVIDER_REP");
  const t = translator((await getPreferences()).locale);
  return <RequestsInbox me={me} sp={await searchParams} base="/provider/requests" title={t("طلبات الإفادة", "Response requests")} description={t("طلبات الإفادة الموجهة إلى جهتكم بشأن شكاوى المستفيدين.", "Requests sent to your organisation about beneficiaries' complaints.")} />;
}
