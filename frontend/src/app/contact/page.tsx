import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact-form";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact the Research Management Cell of Boston International College, Bharatpur, Chitwan.",
};

const EMAIL = "research@bostoncollege.edu.np";

const TOPICS = [
  {
    title: "A paper you submitted",
    text: "Write from the email address on your account and give the reference code (for example BICJOM-2027-0012). To ask for a change to a submitted paper, use “Request a change” on the submission page.",
  },
  {
    title: "Submitting a paper",
    text: (
      <>
        Read the{" "}
        <Link
          href="/journals/bic-jom/submit"
          className="text-brand-700 hover:underline"
        >
          submission guidelines
        </Link>{" "}
        first; they answer most questions about format, length and review.
      </>
    ),
  },
  {
    title: "Your account or personal data",
    text: (
      <>
        Problems signing in, or a request to see, correct or delete your data
        (see the{" "}
        <Link href="/privacy" className="text-brand-700 hover:underline">
          Privacy Policy
        </Link>
        ).
      </>
    ),
  },
  {
    title: "Reviewing, conferences and collaboration",
    text: "Offers to review for the journal, questions about RMC events, and research partnerships.",
  },
];

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  return (
    <StaticPage
      title="Contact"
      intro="Research Management Cell, Boston International College"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <a
          href={`mailto:${EMAIL}`}
          className="rounded-xl border border-slate-200 p-5 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
        >
          <Mail className="size-5 text-brand-600" aria-hidden />
          <p className="mt-3 text-sm font-medium text-slate-500">Email</p>
          <p className="mt-0.5 text-sm font-medium text-slate-900">{EMAIL}</p>
        </a>
        <div className="rounded-xl border border-slate-200 p-5">
          <Phone className="size-5 text-brand-600" aria-hidden />
          <p className="mt-3 text-sm font-medium text-slate-500">Telephone</p>
          <p className="mt-0.5 text-sm font-medium text-slate-900">
            <a href="tel:+97756597077" className="hover:underline">
              056-597077
            </a>
            ,{" "}
            <a href="tel:+97756598892" className="hover:underline">
              056-598892
            </a>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-5">
          <MapPin className="size-5 text-brand-600" aria-hidden />
          <p className="mt-3 text-sm font-medium text-slate-500">Address</p>
          <p className="mt-0.5 text-sm font-medium text-slate-900">
            PO Box 118, Bharatpur-10, Hakim Chowk, Chitwan, Nepal
          </p>
        </div>
      </div>

      <section id="write" className="scroll-mt-24">
        <h2>Send us a message</h2>
        <p className="mt-2">
          Write to the Research Management Cell here and we will reply by email.
        </p>
        <div className="mt-4">
          <ContactForm topic={topic} />
        </div>
      </section>

      <section>
        <h2>What to write to us about</h2>
        <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {TOPICS.map((t) => (
            <div key={t.title} className="p-5">
              <h3 className="font-semibold text-slate-900">{t.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{t.text}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="text-sm text-slate-600">
        We usually reply within a few working days. Decisions on submitted
        papers are sent through this platform and by email, so there is no need
        to ask about the status of a paper; you can follow it in your{" "}
        <Link href="/dashboard" className="text-brand-700 hover:underline">
          dashboard
        </Link>
        .
      </p>
    </StaticPage>
  );
}
