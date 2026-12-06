import { cn } from "@/lib/format";
import type { SubmissionStatus } from "@/lib/types";

const TONE: Record<SubmissionStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  submitted: "bg-amber-50 text-amber-800",
  screening: "bg-sky-50 text-sky-800",
  returned_to_author: "bg-orange-50 text-orange-800",
  desk_rejected: "bg-red-50 text-red-800",
  under_review: "bg-sky-50 text-sky-800",
  revision_requested: "bg-orange-50 text-orange-800",
  accepted: "bg-emerald-50 text-emerald-800",
  rejected: "bg-red-50 text-red-800",
  copyediting: "bg-brand-50 text-brand-800",
  proofing: "bg-brand-50 text-brand-800",
  ready: "bg-brand-50 text-brand-800",
  sent_to_nepjol: "bg-brand-50 text-brand-800",
  published: "bg-emerald-50 text-emerald-800",
  withdrawn: "bg-slate-100 text-slate-500",
};

/** What the author should do next, if anything. */
export const NEXT_STEP: Partial<Record<SubmissionStatus, string>> = {
  draft: "Finish and submit your draft.",
  returned_to_author: "The editors returned your submission. Make the changes and submit again.",
  revision_requested: "Upload your revised manuscript and a response to the reviewers.",
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: SubmissionStatus;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE[status],
        className,
      )}
    >
      {label}
    </span>
  );
}
