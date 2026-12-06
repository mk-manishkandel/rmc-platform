import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { ArticleList } from "@/components/journal-bits";
import { Container } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ journal: string; edition: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { journal, edition } = await params;
  const [j, e] = await Promise.all([api.journal(journal), api.edition(journal, edition)]);
  return { title: `${e.title} — ${j.short_name}` };
}

export default async function EditionPage({ params }: Props) {
  const { journal, edition } = await params;
  const [e, articles] = await Promise.all([
    api.edition(journal, edition),
    api.editionArticles(journal, edition),
  ]);
  return (
    <Container className="py-10">
      <p className="text-sm font-medium text-brand-700">
        {e.kind === "special" ? "Special edition" : "Issue"}
      </p>
      <h2 className="font-serif text-3xl font-semibold text-slate-900">{e.title}</h2>
      {e.theme && <p className="mt-1 text-lg text-slate-700">{e.theme}</p>}
      <p className="mt-2 text-sm text-slate-500">
        {e.published_at && `Published ${formatDate(e.published_at)} · `}
        {articles.length} article{articles.length === 1 ? "" : "s"}
        {e.nepjol_issue_url && (
          <>
            {" · "}
            <a href={e.nepjol_issue_url} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              View on NepJOL <ExternalLink className="size-3" aria-hidden />
            </a>
          </>
        )}
      </p>
      {e.description && <p className="mt-4 max-w-3xl whitespace-pre-line text-slate-700">{e.description}</p>}
      <h3 className="mt-8 border-b border-slate-200 pb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">
        Table of contents
      </h3>
      <ArticleList journal={journal} articles={articles} />
    </Container>
  );
}
