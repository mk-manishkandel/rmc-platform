import Link from "next/link";
import { BookOpen, ExternalLink, FileText } from "lucide-react";
import { authorLine, formatDate } from "@/lib/format";
import type { ArticleSummary, EditionSummary, Journal } from "@/lib/types";
import { Badge } from "./ui";

export function JournalCard({ journal }: { journal: Journal }) {
  const latest = journal.latest_edition;
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">
      <div className="flex items-start gap-4">
        {journal.icon ? (
          // eslint-disable-next-line @next/next/no-img-element -- small uploaded SVG
          <img
            src={journal.icon}
            alt=""
            className="size-14 shrink-0 object-contain"
          />
        ) : (
          <div
            className="grid size-14 shrink-0 place-items-center rounded-lg font-serif text-lg font-bold text-white"
            style={{ backgroundColor: journal.brand_color }}
            aria-hidden
          >
            {journal.short_name.replace(/[^A-Za-z]/g, "").slice(0, 3)}
          </div>
        )}
        <div>
          <h3 className="font-serif text-xl font-semibold text-slate-900">
            <Link
              href={`/journals/${journal.slug}`}
              className="hover:text-brand-700"
            >
              {journal.name}
            </Link>
          </h3>
          <p className="mt-1 text-sm text-slate-600">{journal.tagline}</p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        {journal.issn_online && (
          <div>
            <dt className="text-slate-500">ISSN (online)</dt>
            <dd className="font-medium">{journal.issn_online}</dd>
          </div>
        )}
        <div>
          <dt className="text-slate-500">Articles</dt>
          <dd className="font-medium">{journal.article_count}</dd>
        </div>
        {latest && (
          <div>
            <dt className="text-slate-500">Latest issue</dt>
            <dd className="font-medium">{latest.title}</dd>
          </div>
        )}
      </dl>
      <div className="mt-6 flex flex-wrap gap-3 text-sm font-medium">
        <Link
          href={`/journals/${journal.slug}`}
          className="text-brand-700 hover:underline"
        >
          Journal home →
        </Link>
        <Link
          href={`/journals/${journal.slug}/archive`}
          className="text-brand-700 hover:underline"
        >
          Archive →
        </Link>
      </div>
    </article>
  );
}

export function EditionCard({
  journal,
  edition,
  icon,
}: {
  journal: string;
  edition: EditionSummary;
  /** The journal's square icon; the issue cover is used only when there is no icon. */
  icon?: string | null;
}) {
  const image = icon || edition.cover_image;
  return (
    <Link
      href={`/journals/${journal}/issues/${edition.slug}`}
      className="group flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-4 hover:border-brand-200 hover:bg-brand-50/40"
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- small uploaded image
        <img src={image} alt="" className="size-12 shrink-0 object-contain" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-700 group-hover:bg-brand-100">
          <BookOpen className="size-6" aria-hidden />
        </span>
      )}
      <span>
        <span className="block font-medium text-slate-900">
          {edition.title}
        </span>
        <span className="block text-sm text-slate-500">
          {edition.article_count} article
          {edition.article_count === 1 ? "" : "s"}
          {edition.published_at &&
            ` · Published ${formatDate(edition.published_at)}`}
          {edition.kind === "special" && " · Special edition"}
        </span>
      </span>
    </Link>
  );
}

export function ArticleItem({
  journal,
  article,
  showEdition = false,
}: {
  journal: string;
  article: ArticleSummary;
  showEdition?: boolean;
}) {
  return (
    <li className="py-5">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        {article.article_type && <Badge>{article.article_type}</Badge>}
        {article.status === "retracted" && (
          <Badge className="bg-red-100 text-red-800">Retracted</Badge>
        )}
      </div>
      <h3 className="font-serif text-lg font-semibold leading-snug text-slate-900">
        <Link
          href={`/journals/${journal}/articles/${article.slug}`}
          className="hover:text-brand-700"
        >
          {article.title}
        </Link>
      </h3>
      <p className="mt-1 text-sm text-slate-700">
        {authorLine(article.authors)}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        {showEdition && article.edition && (
          <span>{article.edition.replace(/-/g, " ")}</span>
        )}
        {article.pages && <span>pp. {article.pages}</span>}
        {article.published_at && (
          <span>{formatDate(article.published_at)}</span>
        )}
        {article.doi && (
          <a
            href={`https://doi.org/${article.doi}`}
            className="inline-flex items-center gap-1 text-brand-700 hover:underline"
          >
            doi:{article.doi}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
      </p>
    </li>
  );
}

export function ArticleList({
  journal,
  articles,
  showEdition,
}: {
  journal: string;
  articles: ArticleSummary[];
  showEdition?: boolean;
}) {
  if (!articles.length) {
    return (
      <p className="flex items-center gap-2 py-6 text-slate-500">
        <FileText className="size-4" aria-hidden /> No articles found.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-slate-200">
      {articles.map((a) => (
        <ArticleItem
          key={a.slug}
          journal={journal}
          article={a}
          showEdition={showEdition}
        />
      ))}
    </ul>
  );
}
