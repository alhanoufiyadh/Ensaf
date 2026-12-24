import { Clock3 } from "lucide-react";
import { deadlineStatus } from "@/lib/deadline";
import { fmtDateTime } from "@/lib/format";
import { Badge } from "./Badge";
import { getPreferences } from "@/lib/preferences-server";

export async function DeadlineBadge({ dueDate }: { dueDate: Date }) {
  const { locale } = await getPreferences();
  const deadline = deadlineStatus(dueDate, new Date(), locale);
  return <Badge tone={deadline.tone} dot={false} className="whitespace-normal">
    <Clock3 className="size-3 shrink-0" aria-hidden />
    <time dateTime={dueDate.toISOString()} title={fmtDateTime(dueDate, locale)}>{deadline.text}</time>
  </Badge>;
}
