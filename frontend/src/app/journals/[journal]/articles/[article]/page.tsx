import type { Metadata } from "next";
import Link from "next/link";
import { Download, ExternalLink } from "lucide-react";
import { CiteBox } from "@/components/cite-box";
import { Badge, ButtonLink, Container } from "@/components/ui";
import { api } from "@/lib/api";
import { apaCitation, bibtex, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ journal: string; article: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { journal, article } = await params;
  const a = await api.article(journal, article);
  const hostedHere = !a.nepjol_url;
  // NepJOL is the official copy: point search engines there and only emit Google Scholar
  // tags for articles we host ourselves (e.g. Vol. 1), to avoid duplicate Scholar records.
  const scholar: Record<string, string | string[]> = hostedHere
    ? {
        citation_title: a.title,
        citation_author: a.authors.map((x) => `${x.family_name}, ${x.given_name}`),
        citation_publication_date: a.published_at?.replaceAll("-", "/") ?? "",
        citation_journal_title: a.venue.name,
        citation_issn: a.venue.issn_online,
        citation_volume: String(a.edition?.volume?.number ?? ""),
        citation_issue: String(a.edition?.number ?? ""),
        citation_firstpage: String(a.first_page ?? ""),
        citation_lastpage: String(a.last_page ?? ""),
        citation_pdf_url: a.pdf_url ? new URL(a.pdf_url, "https://rmc.bic.edu.np").toString() : "",
        citation_publisher: a.venue.publisher,
      }
    : {};
  return {
    title: a.title,
    description: a.abstract.slice(0, 300),
    alternates: { canonical: a.nepjol_url || `/journals/${journal}/articles/${article}` },
    openGraph: { type: "article", title: a.title, description: a.abstract.slice(0, 300) },
    other: Object.fromEntries(Object.entries(scholar).filter(([, v]) => v && v.length)),
  };
}

export default async function ArticlePage({ params }: Props) {
  const { journal, article } = await params;
  const a = await api.article(journal, article);
  const citeData = {
    slug: a.slug,
    authors: a.authors,
    published_at: a.published_at,
    title: a.title,
    journal: a.venue.name,
    volume: a.edition?.volume?.number,
    issue: a.edition?.number,
    pages: a.pages,
    doi: a.doi,
    issn: a.venue.issn_online,
  };
  const dates = [
    ["Received", a.received_at],
    ["Revised", a.revised_at],
    ["Accepted", a.accepted_at],
    ["Published", a.published_at],
  ].filter(([, d]) => d) as [string, string][];

  return (
    <Container className="grid gap-10 py-10 lg:grid-cols-3">
      <article className="lg:col-span-2">
        <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
          {a.edition && (
            <Link href={`/journals/${journal}/issues/${a.edition.slug}`} className="hover:text-brand-700">
              {a.edition.title}
            </Link>
          )}
          {a.pages && <span> · pp. {a.pages}</span>}
        </nav>
        <div className="mt-3 flex flex-wrap gap-2">
          {a.article_type && <Badge>{a.article_type}</Badge>}
          {a.status === "retracted" && <Badge className="bg-red-100 text-red-800">Retracted</Badge>}
        </div>
        <h1 className="mt-3 font-serif text-3xl leading-tight font-semibold text-slate-900">{a.title}</h1>
        <ul className="mt-4 space-y-1">
          {a.authors.map((au) => (
            <li key={`${au.family_name}-${au.given_name}`} className="text-slate-800">
              <span className="font-medium">{au.full_name}</span>
              {au.orcid_id && (
                <a href={`https://orcid.org/${au.orcid_id}`} className="ml-2 text-xs text-emerald-700 hover:underline">
                  ORCID
                </a>
              )}
              {au.affiliation && <span className="block text-sm text-slate-500">{au.affiliation}</span>}
            </li>
          ))}
        </ul>

        {a.abstract && (
          <section className="mt-8">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Abstract</h2>
            <p className="mt-2 leading-relaxed whitespace-pre-line text-slate-800">{a.abstract}</p>
          </section>
        )}
        {a.keywords.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Keywords</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {a.keywords.map((k) => (
                <li key={k}>
                  <Link href={`/journals/${journal}/search?q=${encodeURIComponent(k)}`}>
                    <Badge className="hover:bg-brand-100">{k}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {a.references && (
          <section className="mt-8">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">References</h2>
            <div className="mt-2 text-sm whitespace-pre-line text-slate-700">{a.references}</div>
          </section>
        )}
      </article>

      <aside className="space-y-6">
        <section className="space-y-3 rounded-xl border border-slate-200 p-5">
          {a.pdf_url && (
            <ButtonLink href={a.pdf_url} external={!!a.nepjol_url} className="w-full">
              <Download className="size-4" aria-hidden />
              {a.nepjol_url ? "Read PDF on NepJOL" : "Download PDF"}
            </ButtonLink>
          )}
          {a.nepjol_url && (
            <ButtonLink href={a.nepjol_url} external variant="secondary" className="w-full">
              Article page on NepJOL <ExternalLink className="size-4" aria-hidden />
            </ButtonLink>
          )}
          {a.doi && (
            <p className="text-sm">
              <span className="text-slate-500">DOI: </span>
              <a href={a.doi_url} className="break-all text-brand-700 hover:underline">
                {a.doi}
              </a>
            </p>
          )}
          {a.license && (
            <p className="text-sm text-slate-600">
              License:{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/" className="text-brand-700 hover:underline">
                {a.license.replace(/-/g, " ").replace("CC BY ", "CC BY ")}
              </a>
            </p>
          )}
        </section>

        {dates.length > 0 && (
          <section className="rounded-xl border border-slate-200 p-5">
            <h2 className="font-semibold text-slate-900">History</h2>
            <dl className="mt-3 space-y-1 text-sm">
              {dates.map(([label, d]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-slate-500">{label}</dt>
                  <dd>{formatDate(d)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <CiteBox apa={apaCitation(citeData)} bibtex={bibtex(citeData)} />
      </aside>
    </Container>
  );
}
