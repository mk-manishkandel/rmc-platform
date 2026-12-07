/** Conference registration: shapes from /api/v1/conferences/<slug>/registration/ and /registrations/. */

export type RegStatus =
  | "review"
  | "revision"
  | "rejected"
  | "payment_due"
  | "payment_review"
  | "confirmed"
  | "withdrawn";

export type Fee = {
  id: number;
  name: string;
  description: string;
  amount: string;
  currency: string;
  price: string;
  presentsPaper: boolean;
  /** Paper registrations: charged for each attending author. */
  perPerson: boolean;
};

export type PaymentMethod = {
  id: number;
  name: string;
  qr: string;
  details: string[];
  instructions: string;
};

export type Author = {
  name: string;
  affiliation: string;
  email: string;
  phone: string;
  presenter: boolean;
  /** Coming to the conference (the fee is per person). The presenter always is. */
  attending?: boolean;
  /** Client-side row key only. */
  uid?: string;
};

export type RegistrationInfo = {
  slug: string;
  short: string;
  name: string;
  dates: string;
  open: boolean;
  note: string;
  abstractDeadline: string | null;
  abstractClosed: boolean;
  abstractWords: number;
  fullPaper: boolean;
  topics: string[];
  fees: Fee[];
  mine: number | null;
};

export type Registration = {
  id: number;
  reference: string;
  status: RegStatus;
  statusLabel: string;
  createdAt: string;
  conference: {
    slug: string;
    short: string;
    name: string;
    dates: string;
    fullPaper: boolean;
    abstractWords: number;
    topics: string[];
  };
  category: Fee;
  price: string;
  /** e.g. "NPR 4,000 (2 people × NPR 2,000)". */
  priceDetail: string;
  priceEach: string;
  feeEach: string;
  currency: string;
  attendees: number;
  presentsPaper: boolean;
  phone: string;
  affiliation: string;
  designation: string;
  country: string;
  mode: "in_person" | "online";
  track: string;
  title: string;
  presenter: string;
  authors: string;
  authorList: Author[];
  keywords: string;
  abstract: string;
  paperId: string;
  /** Where the paper is presented, once the committee has placed it. */
  session: {
    number: string;
    title: string;
    when: string;
    room: string;
    online: boolean;
  } | null;
  note: string;
  methods: PaymentMethod[];
  payment: {
    method: string;
    transactionId: string;
    receipt: string;
    receiptUrl: string;
    paidAt: string | null;
    confirmedAt: string | null;
  };
  fullPaper: { name: string; url: string };
  /** Set once confirmed: add the conference to a calendar. */
  calendar: { google: string; outlook: string; ics: string } | null;
  canEdit: boolean;
  canChangeAttendance: boolean;
  canPay: boolean;
  canUploadPaper: boolean;
  canWithdraw: boolean;
};

export type RegistrationSummary = {
  id: number;
  reference: string;
  status: RegStatus;
  statusLabel: string;
  conference: string;
  conferenceSlug: string;
  /** False once withdrawn: the person may register again. */
  active: boolean;
  category: string;
  title: string;
  createdAt: string;
};

export const REG_TONE: Record<RegStatus, string> = {
  review: "bg-sky-50 text-sky-800",
  revision: "bg-orange-50 text-orange-800",
  rejected: "bg-red-50 text-red-800",
  payment_due: "bg-amber-50 text-amber-800",
  payment_review: "bg-sky-50 text-sky-800",
  confirmed: "bg-emerald-50 text-emerald-800",
  withdrawn: "bg-slate-100 text-slate-500",
};

/** What the participant should do next, if anything. */
export const REG_NEXT: Partial<Record<RegStatus, string>> = {
  revision: "The committee asked for changes. Update your abstract.",
  payment_due: "Pay the registration fee and upload your receipt.",
};

export const wordCount = (s: string) =>
  s.trim() ? s.trim().split(/\s+/).length : 0;

export const isAttending = (a: Author) => a.presenter || !!a.attending;

/** "NPR 4,000" from an amount and currency, as the server writes prices. */
export function money(amount: number, currency: string) {
  if (!amount) return "Free";
  return `${currency} ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/** "Session I-A: Finance · Day 1 · 14:30–17:00 · Hall 2". */
export function sessionText(s: NonNullable<Registration["session"]>) {
  return [
    `Session ${s.number}: ${s.title}`,
    s.when,
    s.room,
    s.online ? "Online" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
