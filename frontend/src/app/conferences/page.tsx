import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { ConferenceCard } from "@/components/conference-bits";
import { Container, PageHeader } from "@/components/ui";
import { CONFERENCES } from "@/lib/conferences";

export const metadata: Metadata = {
  title: "Conferences",
  description:
    "Research conferences organised by the Research Management Cell of Boston International College: the BIC National Research Conference and the BIC International Conference.",
};

export default function ConferencesPage() {
  const papers = CONFERENCES.reduce(
    (n, c) => n + parseInt(c.stats[0][0], 10),
    0,
  );
  return (
    <>
      <PageHeader title="Conferences">
        Since 2021 the Research Management Cell has brought researchers,
        teachers and practitioners together in Bharatpur to present and discuss
        research in management and the social sciences.
      </PageHeader>
      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-14">
        <section aria-labelledby="past-heading" className="min-w-0">
          <h2
            id="past-heading"
            className="font-serif text-2xl font-semibold text-slate-900"
          >
            Past conferences
          </h2>
          <div className="mt-6 space-y-5">
            {CONFERENCES.map((c) => (
              <ConferenceCard key={c.slug} conf={c} />
            ))}
          </div>
        </section>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl bg-brand-900 p-6 text-white">
            <Megaphone className="size-6 text-brand-200" aria-hidden />
            <h2 className="mt-3 font-semibold">Next conference</h2>
            <p className="mt-2 text-sm leading-relaxed text-brand-100">
              The call for papers for the next BIC conference will be published
              here, with online abstract submission.
            </p>
            <p className="mt-3 text-sm text-brand-100">
              Questions:{" "}
              <a
                href="mailto:research@bostoncollege.edu.np"
                className="font-medium text-white underline underline-offset-2"
              >
                research@bostoncollege.edu.np
              </a>
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 p-6 text-sm">
            <div>
              <dt className="text-slate-500">Conferences</dt>
              <dd className="mt-1 text-2xl font-semibold text-slate-900">
                {CONFERENCES.length}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Papers presented</dt>
              <dd className="mt-1 text-2xl font-semibold text-slate-900">
                {papers}+
              </dd>
            </div>
          </dl>
          <p className="text-sm text-slate-600">
            Conference authors are welcome to submit their full papers to the{" "}
            <Link
              href="/journals/bic-jom"
              className="text-brand-700 hover:underline"
            >
              BIC Journal of Management
            </Link>
            .
          </p>
        </aside>
      </Container>
    </>
  );
}
