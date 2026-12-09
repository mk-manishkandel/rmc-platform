"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpenCheck, Plus } from "lucide-react";
import { Alert, ButtonLink, Container } from "@/components/ui";
import { ListSkeleton, Loading } from "@/components/skeleton";
import { api, goToLogin } from "@/lib/client";
import { cn, formatDate } from "@/lib/format";
import { PUB_TONE, sourceLine, type MyPublication } from "@/lib/publications";

export function MyPublications() {
  const saved = useSearchParams().get("saved");
  const [items, setItems] = useState<MyPublication[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<MyPublication[]>("GET", "/my-publications/").then((r) => {
      if (r.ok) setItems(r.data);
      else if (r.status === 401 || r.status === 403) goToLogin();
      else setError(r.error);
    });
  }, []);

  return (
    <Container className="py-10">
      <nav className="text-sm text-slate-500">
        <Link href="/dashboard" className="hover:text-brand-700">
          Dashboard
        </Link>{" "}
        / My publications
      </nav>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">
            My publications
          </h1>
          <p className="mt-1 max-w-2xl text-slate-600">
            Add papers you have published. Once the Research Management Cell
            approves them, they appear on the{" "}
            <Link
              href="/publications"
              className="text-brand-700 hover:underline"
            >
              student & faculty publications
            </Link>{" "}
            page.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/dashboard/publications/orcid" variant="secondary">
            Import from ORCID
          </ButtonLink>
          <ButtonLink href="/dashboard/publications/new">
            <Plus className="size-4" aria-hidden /> Add a publication
          </ButtonLink>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {saved && (
          <Alert tone="success">
            Saved. The Research Management Cell will check it and you will get
            an email when it is approved.
          </Alert>
        )}
        {error && <Alert tone="error">{error}</Alert>}
      </div>

      {!items && !error && (
        <Loading label="Loading your publications">
          <ListSkeleton rows={3} className="mt-8" />
        </Loading>
      )}

      {items && items.length === 0 && (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center">
          <BookOpenCheck
            className="mx-auto size-8 text-slate-400"
            aria-hidden
          />
          <p className="mt-3 font-medium text-slate-900">No publications yet</p>
          <p className="mt-1 text-sm text-slate-600">
            Add a paper, chapter or book you have published, with its DOI or a
            link.
          </p>
          <ButtonLink href="/dashboard/publications/new" className="mt-5">
            Add a publication
          </ButtonLink>
        </div>
      )}

      {items && items.length > 0 && (
        <ul className="mt-8 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {items.map((p) => (
            <li key={p.id}>
              <Link
                href={`/dashboard/publications/${p.id}`}
                className={cn(
                  "block px-5 py-4 hover:bg-slate-50/60",
                  String(p.id) === saved && "bg-emerald-50/40",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{p.title}</p>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {sourceLine(p)}, {p.year}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {p.kind_label} · added {formatDate(p.created_at)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      PUB_TONE[p.status],
                    )}
                  >
                    {p.status_label}
                  </span>
                </div>
                {p.status === "rejected" && p.admin_note && (
                  <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
                    {p.admin_note}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
