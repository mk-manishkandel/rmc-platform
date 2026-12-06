import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { ArticleList } from "@/components/journal-bits";
import { Container } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Search articles" };

type Props = {
  params: Promise<{ journal: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
};

export default async function SearchPage({ params, searchParams }: Props) {
  const { journal } = await params;
  const { q = "", page = "1" } = await searchParams;
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const results = await api.articles(journal, { q: q.trim(), page: pageNum });
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <Container className="py-10">
      <form role="search" className="flex max-w-2xl gap-2">
        <label htmlFor="q" className="sr-only">Search articles</label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search titles, abstracts, keywords, authors…"
          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none"
        />
        <button className="inline-flex items-center gap-2 rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
          <Search className="size-4" aria-hidden /> Search
        </button>
      </form>
      <p className="mt-6 text-sm text-slate-500">
        {results.count} article{results.count === 1 ? "" : "s"}
        {q && <> matching “{q}”</>}
      </p>
      <ArticleList journal={journal} articles={results.results} showEdition />
      {(results.previous || results.next) && (
        <nav aria-label="Pagination" className="mt-6 flex justify-between text-sm font-medium">
          {results.previous ? <Link href={qs(pageNum - 1)} className="text-brand-700">← Previous</Link> : <span />}
          {results.next ? <Link href={qs(pageNum + 1)} className="text-brand-700">Next →</Link> : <span />}
        </nav>
      )}
    </Container>
  );
}
