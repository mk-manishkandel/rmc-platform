import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { Container } from "@/components/ui";

/**
 * Grey placeholders shown while a page or panel loads, shaped like what is coming so the
 * layout does not jump. The shimmer is turned off for people who ask for reduced motion.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-md bg-slate-200/70 motion-safe:animate-pulse",
        className,
      )}
    />
  );
}

/** Wraps a skeleton so screen readers hear "Loading" once, not a pile of empty boxes. */
export function Loading({
  label = "Loading",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

/** A few lines of text; the last one shorter, as in a real paragraph. */
export function TextLines({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          key={i}
          className={cn("h-3.5", i === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

/** The grey band with a title at the top of most pages (see PageHeader). */
export function PageHeaderSkeleton({ eyebrow = true }: { eyebrow?: boolean }) {
  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <Container className="py-10">
        {eyebrow && <Skeleton className="mb-3 h-4 w-40" />}
        <Skeleton className="h-9 w-2/3 max-w-xl" />
        <TextLines lines={2} className="mt-4 max-w-3xl" />
      </Container>
    </div>
  );
}

/** A card: optional cover band, title, two lines of detail. */
export function CardSkeleton({ cover = false }: { cover?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {cover && <Skeleton className="h-36 rounded-none" />}
      <div className="space-y-3 p-5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-5 w-5/6" />
        <TextLines lines={2} />
      </div>
    </div>
  );
}

export function CardGridSkeleton({
  count = 6,
  cover = false,
  className,
}: {
  count?: number;
  cover?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-6 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} cover={cover} />
      ))}
    </div>
  );
}

/** Rows of a list: a short label, a title and a source line. */
export function ListSkeleton({
  rows = 5,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white",
        className,
      )}
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2.5 p-5">
          <div className="flex gap-2">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className={cn("h-5", i % 2 ? "w-3/4" : "w-5/6")} />
          <Skeleton className="h-3.5 w-1/2" />
        </div>
      ))}
    </div>
  );
}

/** A form: label + input pairs and a button. */
export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <div className="space-y-6">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className={cn("h-10", i === 3 ? "h-28" : "")} />
        </div>
      ))}
      <Skeleton className="h-10 w-40" />
    </div>
  );
}

/** A page made of a header band and a grid of cards (lists of journals, conferences …). */
export function GridPageSkeleton({ cover = false }: { cover?: boolean }) {
  return (
    <Loading>
      <PageHeaderSkeleton />
      <Container className="py-10">
        <CardGridSkeleton cover={cover} />
      </Container>
    </Loading>
  );
}

/** A page made of a header band and a list (search results, archive, publications …). */
export function ListPageSkeleton({ filters = true }: { filters?: boolean }) {
  return (
    <Loading>
      <PageHeaderSkeleton />
      <Container className="space-y-6 py-10">
        {filters && <Skeleton className="h-16 rounded-xl" />}
        <ListSkeleton />
      </Container>
    </Loading>
  );
}

/** A reading page: header band, then text beside a narrow side column. */
export function ArticlePageSkeleton() {
  return (
    <Loading>
      <PageHeaderSkeleton />
      <Container className="grid gap-10 py-10 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-8">
          <TextLines lines={4} />
          <TextLines lines={6} />
          <TextLines lines={5} />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-11" />
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
      </Container>
    </Loading>
  );
}

/** The signed-in area: a greeting, a row of panels and a table. */
export function DashboardSkeleton() {
  return (
    <Loading>
      <Container className="py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-9 w-72" />
            <Skeleton className="h-4 w-56" />
          </div>
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <ListSkeleton rows={4} className="mt-8" />
      </Container>
    </Loading>
  );
}

/** A narrow page with a title and a form (add a publication, profile …). */
export function FormPageSkeleton() {
  return (
    <Loading>
      <Container className="max-w-3xl py-10">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-3 h-9 w-72" />
        <TextLines lines={2} className="mt-3 mb-8" />
        <FormSkeleton />
      </Container>
    </Loading>
  );
}
