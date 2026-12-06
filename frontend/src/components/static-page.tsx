import type { ReactNode } from "react";
import { Alert, Container, PageHeader } from "./ui";

export function StaticPage({
  title,
  intro,
  draft,
  children,
}: {
  title: string;
  intro?: ReactNode;
  draft?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <PageHeader title={title}>{intro}</PageHeader>
      <Container className="max-w-3xl py-10">
        {draft && (
          <div className="mb-8">
            <Alert>
              This is a summary. The full policy is being finalised by the Research Management Cell
              and will be published here.
            </Alert>
          </div>
        )}
        <div className="space-y-6 leading-relaxed text-slate-700 [&_h2]:mt-8 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
      </Container>
    </>
  );
}
