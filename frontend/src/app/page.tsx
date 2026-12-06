import Link from "next/link";
import { ArrowRight, BookOpenCheck, Globe2, Users } from "lucide-react";
import { CallCard } from "@/components/call-for-papers";
import { ArticleList, JournalCard } from "@/components/journal-bits";
import { ButtonLink, Container } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const journals = await api.journals();
  const primary = journals[0];
  const [latest, details] = await Promise.all([
    primary ? api.articles(primary.slug) : null,
    Promise.all(journals.map((j) => api.journal(j.slug))),
  ]);
  const calls = details.flatMap((j) => j.open_calls.map((call) => ({ journal: j, call })));

  return (
    <>
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #3b5bdb 0, transparent 40%), radial-gradient(circle at 80% 60%, #d97706 0, transparent 35%)",
          }}
          aria-hidden
        />
        <Container className="relative py-20 sm:py-24">
          <p className="text-sm font-medium tracking-wide text-brand-100 uppercase">
            Boston International College
          </p>
          <h1 className="mt-3 max-w-3xl font-serif text-4xl font-semibold leading-tight sm:text-5xl">
            Research Management Cell
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-brand-100">
            Publishing peer-reviewed research, supporting scholars through every step from
            submission to publication, and connecting researchers across Nepal and beyond.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/journals" className="bg-white text-brand-800 hover:bg-brand-50">
              Explore our journals <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink
              href="/journals/bic-jom/submit"
              variant="ghost"
              className="text-white ring-1 ring-white/40 hover:bg-white/10"
            >
              Submit a paper
            </ButtonLink>
          </div>
        </Container>
      </section>

      {calls.length > 0 && (
        <section aria-labelledby="calls-heading" className="border-b border-slate-200 bg-brand-50/50">
          <Container className="py-12">
            <h2 id="calls-heading" className="font-serif text-2xl font-semibold text-slate-900">
              Call for papers
            </h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {calls.map(({ journal, call }) => (
                <CallCard
                  key={`${journal.slug}-${call.slug}`}
                  journal={journal.slug}
                  journalName={journal.name}
                  call={call}
                />
              ))}
            </div>
          </Container>
        </section>
      )}

      <Container className="py-14">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            { icon: BookOpenCheck, title: "Peer reviewed", text: "Every research article is reviewed by independent experts." },
            { icon: Globe2, title: "Open access", text: "All articles are free to read, with DOIs, under CC BY 4.0." },
            { icon: Users, title: "For researchers", text: "Faculty, students and scholars from any institution can submit." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-1 size-6 shrink-0 text-brand-700" aria-hidden />
              <div>
                <h2 className="font-semibold text-slate-900">{title}</h2>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>

      <section className="border-y border-slate-200 bg-slate-50">
        <Container className="py-14">
          <h2 className="font-serif text-2xl font-semibold text-slate-900">Our journals</h2>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {journals.map((j) => (
              <JournalCard key={j.slug} journal={j} />
            ))}
          </div>
        </Container>
      </section>

      {primary && latest && (
        <Container className="py-14">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-slate-900">Latest articles</h2>
            <Link
              href={`/journals/${primary.slug}/archive`}
              className="text-sm font-medium text-brand-700 hover:underline"
            >
              View all issues →
            </Link>
          </div>
          <ArticleList journal={primary.slug} articles={latest.results.slice(0, 5)} showEdition />
        </Container>
      )}
    </>
  );
}
