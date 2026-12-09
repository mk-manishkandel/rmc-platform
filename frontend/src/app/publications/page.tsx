import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink, Plus, Search } from "lucide-react";
import { ButtonLink, Container, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/format";
import { type Publication, sourceLine } from "@/lib/publications";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Student & faculty publications",
  description:
    "Research papers, chapters and books published by students and faculty of Boston International College.",
};

type Params = {
  q?: string;
  year?: string;
  kind?: string;
  role?: string;
  page?: string;
};

const select =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

export default async function PublicationsPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const params = {
    q: sp.q?.trim() ?? "",
    year: sp.year ?? "",
    kind: sp.kind ?? "",
    role: sp.role ?? "",
    page: sp.page && Number(sp.page) > 1 ? sp.page : "",
  };
  const data = await api.publications(params);
  const page = Number(params.page || 1);
  const filtered = Boolean(
    params.q || params.year || params.kind || params.role,
  );
  const href = (p: number) => {
    const qs = new URLSearchParams(
      Object.entries({ ...params, page: p > 1 ? String(p) : "" }).filter(
        ([, v]) => v,
      ),
    );
    return `/publications${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader
        eyebrow="Research Management Cell"
        title="Student & faculty publications"
      >
        <p>
          Papers, chapters and books by the students and faculty of Boston
          International College, published in journals and proceedings in Nepal
          and abroad. Each entry is checked by the Research Management Cell
          before it appears here.
        </p>
        <div className="mt-5">
          <ButtonLink href="/dashboard/publications/new">
            <Plus className="size-4" aria-hidden /> Add your publication
          </ButtonLink>
        </div>
      </PageHeader>

      <Container className="py-10">
        <form
          action="/publications"
          role="search"
          className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"
        >
          <label className="min-w-56 flex-1">
            <span className="sr-only">Search</span>
            <span className="relative block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <input
                type="search"
                name="q"
                defaultValue={params.q}
                placeholder="Title, author, journal or keyword"
                className={cn(select, "w-full pl-9")}
              />
            </span>
          </label>
          <label>
            <span className="sr-only">Type</span>
            <select name="kind" defaultValue={params.kind} className={select}>
              <option value="">All types</option>
              {data.kinds.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">By</span>
            <select name="role" defaultValue={params.role} className={select}>
              <option value="">Students and faculty</option>
              {data.roles.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Year</span>
            <select name="year" defaultValue={params.year} className={select}>
              <option value="">Any year</option>
              {data.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-800"
          >
            Search
          </button>
          {filtered && (
            <Link
              href="/publications"
              className="px-2 py-2 text-sm text-slate-600 hover:text-brand-700"
            >
              Clear
            </Link>
          )}
        </form>

        <p className="mt-6 text-sm text-slate-600" aria-live="polite">
          {data.count === 0
            ? filtered
              ? "No publications match your search."
              : "No publications are listed yet."
            : `${data.count} publication${data.count === 1 ? "" : "s"}${filtered ? " found" : ""}`}
        </p>

        {data.count === 0 && !filtered && (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center">
            <p className="font-medium text-slate-900">
              Be the first to add your work
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Published a paper? Sign in and add it. It appears here once the
              RMC approves it.
            </p>
            <ButtonLink href="/dashboard/publications/new" className="mt-5">
              Add your publication
            </ButtonLink>
          </div>
        )}

        <ol className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
          {data.results.map((p) => (
            <PublicationItem key={p.id} p={p} />
          ))}
        </ol>

        {(data.previous || data.next) && (
          <nav
            aria-label="Pages"
            className="mt-8 flex items-center justify-between text-sm"
          >
            {data.previous ? (
              <Link
                href={href(page - 1)}
                className="font-medium text-brand-700 hover:underline"
              >
                ← Newer
              </Link>
            ) : (
              <span />
            )}
            <span className="text-slate-500">Page {page}</span>
            {data.next ? (
              <Link
                href={href(page + 1)}
                className="font-medium text-brand-700 hover:underline"
              >
                Older →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Container>
    </>
  );
}

function PublicationItem({ p }: { p: Publication }) {
  return (
    <li className="py-6">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
          {p.kind_label}
        </span>
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-medium text-brand-800">
          {p.role_label}
          {p.programme && ` · ${p.programme}`}
        </span>
        <span className="text-slate-500">{p.year}</span>
      </div>
      <h2 className="mt-2 font-serif text-lg leading-snug font-semibold text-slate-900">
        {p.link ? (
          <a
            href={p.link}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-brand-700 hover:underline"
          >
            {p.title}
          </a>
        ) : (
          p.title
        )}
      </h2>
      <p className="mt-1 text-sm text-slate-700">{p.authors}</p>
      <p className="mt-0.5 text-sm text-slate-600 italic">{sourceLine(p)}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {p.doi ? (
          <a
            href={p.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-brand-700 hover:underline"
          >
            doi:{p.doi} <ExternalLink className="size-3" aria-hidden />
          </a>
        ) : (
          p.url && (
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-brand-700 hover:underline"
            >
              Read the paper <ArrowRight className="size-3" aria-hidden />
            </a>
          )
        )}
        {p.indexed_in && (
          <span className="text-slate-500">Indexed in {p.indexed_in}</span>
        )}
      </div>
      {p.abstract && (
        <details className="group mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-slate-700 hover:text-brand-700">
            Abstract
          </summary>
          <p className="mt-2 leading-relaxed whitespace-pre-line text-slate-600">
            {p.abstract}
          </p>
          {p.keywords && (
            <p className="mt-2 text-slate-500">
              <span className="font-medium text-slate-600">Keywords:</span>{" "}
              {p.keywords}
            </p>
          )}
        </details>
      )}
    </li>
  );
}
