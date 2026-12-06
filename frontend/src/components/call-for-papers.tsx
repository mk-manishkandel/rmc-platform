import { CalendarClock, Mail } from "lucide-react";
import { formatDate, cn } from "@/lib/format";
import type { EditionSummary } from "@/lib/types";
import { ButtonLink } from "./ui";

function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

function Status({ call }: { call: EditionSummary }) {
  if (call.is_accepting_submissions) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
        Open for submissions
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700">
      <span className="size-1.5 rounded-full bg-amber-500" aria-hidden />
      {call.cfp_opens_at ? `Opens ${formatDate(call.cfp_opens_at)}` : "Opening soon"}
    </span>
  );
}

function Deadline({ call }: { call: EditionSummary }) {
  if (!call.cfp_closes_at) return null;
  const days = daysUntil(call.cfp_closes_at);
  return (
    <p className="mt-3 flex items-center gap-2 text-sm text-slate-700">
      <CalendarClock className="size-4 shrink-0 text-slate-400" aria-hidden />
      <span>
        Deadline <span className="font-medium text-slate-900">{formatDate(call.cfp_closes_at)}</span>
        {call.is_accepting_submissions && days > 0 && (
          <span className="text-slate-500">
            {" "}
            · {days} day{days === 1 ? "" : "s"} left
          </span>
        )}
      </span>
    </p>
  );
}

/** One call for papers, as a card. */
export function CallCard({
  journal,
  call,
  journalName,
  className,
  showAction = true,
  byEmail = false,
}: {
  journal: string;
  call: EditionSummary;
  journalName?: string;
  className?: string;
  showAction?: boolean;
  /** Say how to submit (by email until online submission opens). */
  byEmail?: boolean;
}) {
  return (
    <article className={cn("rounded-xl border border-slate-200 bg-white p-5", className)}>
      <Status call={call} />
      {journalName && <p className="mt-2 text-sm text-slate-500">{journalName}</p>}
      <h3 className="mt-1 font-serif text-lg font-semibold leading-snug text-slate-900">{call.title}</h3>
      {call.theme && <p className="mt-1 text-sm text-slate-600">Theme: {call.theme}</p>}
      <Deadline call={call} />
      {byEmail && call.is_accepting_submissions && (
        <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
          <Mail className="size-4 shrink-0 text-slate-400" aria-hidden />
          Submissions by email
        </p>
      )}
      {showAction && (
        <ButtonLink
          href={`/journals/${journal}/submit`}
          variant={call.is_accepting_submissions ? "primary" : "secondary"}
          className="mt-4 w-full"
        >
          {call.is_accepting_submissions ? "Submit a paper" : "Read submission guidelines"}
        </ButtonLink>
      )}
    </article>
  );
}
