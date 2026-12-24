import { getTranslator } from "@/lib/preferences-server";
import Link from "next/link";
import { withParams, type SP } from "@/lib/url";
import { cn } from "@/lib/cn";

export { PERIODS, periodFrom } from "@/lib/period";
import { PERIODS } from "@/lib/period";

export async function PeriodSwitch({ active, path, sp }: { active: string; path: string; sp?: SP }) {
  const translate = await getTranslator();
  return (
    <nav aria-label={translate("الفترة", "Period")} className="inline-flex rounded-md border border-line-strong bg-surface p-0.5 text-sm">
      {PERIODS.map((p) => (
        <Link key={p.key} href={sp ? withParams(path, sp, { period: p.key }) : `${path}?period=${p.key}`} scroll={false} aria-current={p.key === active ? "page" : undefined}
          className={cn("rounded px-3 py-1.5 font-medium", p.key === active ? "bg-brand-700 text-white" : "text-ink-600 hover:bg-ink-900/5")}>
          {translate(p.label, p.labelEn)}
        </Link>
      ))}
    </nav>
  );
}

