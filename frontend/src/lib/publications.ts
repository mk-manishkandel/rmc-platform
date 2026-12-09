/** Student and faculty publications: papers published elsewhere, listed once approved. */

export type Option = { value: string; label: string };

export type Publication = {
  id: number;
  kind: string;
  kind_label: string;
  title: string;
  authors: string;
  venue: string;
  year: number;
  volume: string;
  issue: string;
  pages: string;
  doi: string;
  url: string;
  link: string;
  indexed_in: string;
  abstract: string;
  keywords: string;
  role: string;
  role_label: string;
  programme: string;
};

export type MyPublication = Publication & {
  student_id: string;
  student_email: string;
  semester: string;
  status: "pending" | "approved" | "rejected";
  status_label: string;
  admin_note: string;
  created_at: string;
  updated_at: string;
};

export type PublicationPage = {
  count: number;
  next: string | null;
  previous: string | null;
  results: Publication[];
  years: number[];
  kinds: Option[];
  roles: Option[];
};

export const KINDS: Option[] = [
  { value: "journal_article", label: "Journal article" },
  { value: "conference_paper", label: "Conference paper" },
  { value: "case_study", label: "Case study" },
  { value: "book_chapter", label: "Book chapter" },
  { value: "book", label: "Book" },
  { value: "report", label: "Report or working paper" },
  { value: "other", label: "Other" },
];

export const ROLES: Option[] = [
  { value: "student", label: "Student" },
  { value: "faculty", label: "Faculty" },
  { value: "staff", label: "Staff" },
  { value: "alumni", label: "Alumni" },
];

export const PUB_TONE: Record<MyPublication["status"], string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
};

/** "Journal Name, 7(1), 1–15" — the details after the venue, as in a reference list. */
export function sourceLine(p: Publication): string {
  let s = p.venue;
  if (p.volume) s += `, ${p.volume}${p.issue ? `(${p.issue})` : ""}`;
  else if (p.issue) s += `, no. ${p.issue}`;
  if (p.pages) s += `, ${p.pages.replace("-", "–")}`;
  return s;
}
