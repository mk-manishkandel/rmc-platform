import type { Metadata } from "next";
import { CheckCircle2, Mail } from "lucide-react";
import { CallCard } from "@/components/call-for-papers";
import { ButtonLink, Container } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Submit a paper" };

const CHECKLIST = [
  "The article is original and not submitted or published anywhere else.",
  "It follows the journal's prescribed format (APA referencing).",
  "All authors have agreed to the submission and the author list.",
  "An abstract and 4–6 keywords are included.",
];

const STEPS = [
  ["Submit online", "Fill in the details, add your co-authors and upload your manuscript. You get a reference number straight away."],
  ["Editorial check", "The editors confirm the paper fits the journal's scope and format."],
  ["Peer review", "Independent reviewers assess the paper; you may be asked to revise it."],
  ["Publication", "Accepted papers are published open access on NepJOL with a DOI."],
];

export default async function SubmitPage({ params }: { params: Promise<{ journal: string }> }) {
  const journal = await api.journal((await params).journal);
  const facts = [
    journal.issn_online && ["ISSN (online)", journal.issn_online],
    journal.publishing_host === "nepjol" && ["Published on", "NepJOL, with DOIs"],
    journal.default_license && ["Licence", journal.default_license.replace(/-/g, " ")],
  ].filter(Boolean) as [string, string][];

  return (
    <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
      <div className="min-w-0">
        <h2 className="font-serif text-2xl font-semibold text-slate-900">Submit a paper</h2>
        <p className="mt-3 text-slate-700">
          {journal.name} invites original, research-based articles in management and related
          multidisciplinary fields from researchers and scholars.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-brand-50 p-5 ring-1 ring-brand-100">
          <p className="min-w-0 flex-1 text-sm text-brand-900">
            <strong className="font-semibold">Submit online.</strong> Create a free account, fill in
            the details and upload your files. You can save a draft, and you can follow every step of
            the review from your dashboard.
          </p>
          <ButtonLink href={`/submit?journal=${journal.slug}`}>Start a submission</ButtonLink>
        </div>

        {journal.open_calls.length > 0 && (
          <section className="mt-10">
            <h3 className="font-semibold text-slate-900">Current calls for papers</h3>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {journal.open_calls.map((c) => (
                <CallCard key={c.slug} journal={journal.slug} call={c} showAction={false} />
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 space-y-10">
          <section>
            <h3 className="font-semibold text-slate-900">Before you submit</h3>
            <ul className="mt-4 grid gap-x-8 gap-y-3 text-slate-700 md:grid-cols-2">
              {CHECKLIST.map((t) => (
                <li key={t} className="flex gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="font-semibold text-slate-900">What happens next</h3>
            <ol className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-medium text-slate-900">{title}</p>
                    <p className="text-sm text-slate-600">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      <aside className="space-y-6 lg:pt-1">
        <section className="rounded-xl border border-slate-200 p-5">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <Mail className="size-5 text-brand-700" aria-hidden /> Contact
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            Research Department, Boston International College
            <br />
            Bharatpur-10, Hakim Chowk, Chitwan
            <br />
            Tel: 056-597077, 056-598892
            {journal.contact_email && (
              <>
                <br />
                <a href={`mailto:${journal.contact_email}`} className="text-brand-700 hover:underline">
                  {journal.contact_email}
                </a>
              </>
            )}
          </p>
        </section>
        <section className="rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900">About the journal</h3>
          <dl className="mt-3 divide-y divide-slate-100 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </aside>
    </Container>
  );
}
