import type { ReactNode } from "react";
import { PageNav } from "./page-nav";
import { Alert, Container, PageHeader } from "./ui";

export function StaticPage({
  title,
  intro,
  draft,
  updated,
  children,
}: {
  title: string;
  intro?: ReactNode;
  draft?: boolean;
  /** "Last updated" date shown under the page, e.g. "6 December 2026". */
  updated?: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageHeader title={title}>{intro}</PageHeader>
      <Container className="grid gap-10 py-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
        <PageNav />
        <div className="min-w-0">
          {draft && (
            <div className="mb-8">
              <Alert>
                This is a summary. The full policy is being finalised by the
                Research Management Cell and will be published here.
              </Alert>
            </div>
          )}
          <div className="space-y-6 leading-relaxed text-slate-700 [&_h2]:mt-8 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h2:first-child]:mt-0 [&_li]:ml-5 [&_li]:list-disc">
            {children}
          </div>
          {updated && (
            <p className="mt-10 border-t border-slate-100 pt-4 text-sm text-slate-500">
              Last updated {updated}
            </p>
          )}
        </div>
      </Container>
    </>
  );
}
