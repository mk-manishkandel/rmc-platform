import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CallCard } from "@/components/call-for-papers";
import { ArticleList, EditionCard } from "@/components/journal-bits";
import { ButtonLink, Container } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ journal: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const j = await api.journal((await params).journal);
  return { title: j.name, description: j.tagline };
}

export default async function JournalHome({ params }: Props) {
  const { journal: slug } = await params;
  const [journal, editions] = await Promise.all([
    api.journal(slug),
    api.editions(slug),
  ]);
  const current = editions[0];
  const currentArticles = current
    ? await api.editionArticles(slug, current.slug)
    : [];

  return (
    <Container className="grid gap-10 py-10 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {current ? (
          <>
            <div className="flex items-end justify-between">
              <div>
                <p className="text-sm font-medium text-brand-700">
                  Current issue
                </p>
                <h2 className="font-serif text-2xl font-semibold text-slate-900">
                  {current.title}
                </h2>
              </div>
              <Link
                href={`/journals/${slug}/issues/${current.slug}`}
                className="text-sm font-medium text-brand-700 hover:underline"
              >
                Full table of contents →
              </Link>
            </div>
            <ArticleList journal={slug} articles={currentArticles} />
          </>
        ) : (
          <p className="text-slate-600">No issues have been published yet.</p>
        )}
      </div>

      <aside className="space-y-8">
        {journal.open_calls.length > 0 ? (
          <section aria-labelledby="cfp-heading" className="space-y-3">
            <h2 id="cfp-heading" className="font-semibold text-slate-900">
              Call for papers
            </h2>
            {journal.open_calls.map((c) => (
              <CallCard
                key={c.slug}
                journal={slug}
                call={c}
                className="border-brand-200 bg-brand-50/40"
              />
            ))}
            <Link
              href={`/journals/${slug}/submit`}
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              Submission guidelines{" "}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </section>
        ) : (
          <section className="rounded-xl border border-slate-200 p-5">
            <h2 className="font-semibold text-slate-900">
              Submit your research
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {journal.name} welcomes original research and review articles in
              management and related fields.
            </p>
            <ButtonLink
              href={`/journals/${slug}/submit`}
              className="mt-4 w-full"
            >
              Submit a paper
            </ButtonLink>
          </section>
        )}

        {(journal.aims_and_scope || journal.description) && (
          <section>
            <h2 className="font-semibold text-slate-900">Aims &amp; scope</h2>
            <div className="prose-text mt-2 text-sm text-slate-600 whitespace-pre-line">
              {journal.aims_and_scope || journal.description}
            </div>
          </section>
        )}

        <section>
          <h2 className="font-semibold text-slate-900">Issues</h2>
          <div className="mt-3 space-y-2">
            {editions.slice(0, 4).map((e) => (
              <EditionCard
                key={e.slug}
                journal={slug}
                edition={e}
                icon={journal.icon}
              />
            ))}
          </div>
        </section>

        {journal.board.length > 0 && (
          <section>
            <h2 className="font-semibold text-slate-900">Editorial board</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {journal.board.map((m) => (
                <li key={`${m.position}-${m.name}`}>
                  <span className="font-medium text-slate-900">{m.name}</span>
                  <span className="block text-slate-500">
                    {m.position}
                    {m.affiliation && `, ${m.affiliation}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </Container>
  );
}
