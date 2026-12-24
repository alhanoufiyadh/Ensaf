import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { PrintButton } from "./PrintButton";

/** Print views: no app chrome, A4-friendly, auto-hidden controls. */
export default async function PrintLayout({ children }: { children: React.ReactNode }) {
  if (!(await getCurrentUser())) redirect("/login");
  return (
    <div className="min-h-dvh bg-canvas py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 px-4"><PrintButton /></div>
      <article className="mx-auto max-w-[210mm] bg-surface px-[16mm] py-[14mm] shadow-sm print:max-w-none print:bg-white print:px-0 print:py-0 print:shadow-none">{children}</article>
    </div>
  );
}
