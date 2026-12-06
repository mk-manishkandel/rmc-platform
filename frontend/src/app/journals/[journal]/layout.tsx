import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Journal pages carry the journal's own mark in the browser tab. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ journal: string }>;
}): Promise<Metadata> {
  const journal = await api.journal((await params).journal).catch(() => null);
  return journal?.icon ? { icons: { icon: journal.icon } } : {};
}

export default async function JournalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ journal: string }>;
}) {
  const { journal: slug } = await params;
  const journal = await api.journal(slug);
  const tabs = [
    { href: `/journals/${slug}`, label: "Home" },
    { href: `/journals/${slug}/archive`, label: "Archive" },
    { href: `/journals/${slug}/search`, label: "Search" },
    { href: `/journals/${slug}/submit`, label: "Submit" },
  ];
  return (
    <>
      <div
        className="border-b border-slate-200"
        style={{ backgroundColor: `${journal.brand_color}0d` }}
      >
        <Container className="py-8">
          <Link
            href={`/journals/${slug}`}
            className="inline-block font-serif text-2xl font-semibold text-slate-900 sm:text-3xl"
          >
            {journal.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded SVG logo
              <img
                src={journal.logo}
                alt={journal.name}
                className="h-16 w-auto sm:h-20"
              />
            ) : (
              journal.name
            )}
          </Link>
          <p
            className={
              journal.logo
                ? "mt-3 text-sm text-slate-600"
                : "mt-1 text-sm text-slate-600"
            }
          >
            {journal.issn_online && <>ISSN {journal.issn_online} (online) · </>}
            {journal.publisher}
            {journal.nepjol_url && (
              <>
                {" · "}
                <a
                  href={journal.nepjol_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-slate-300 underline-offset-2 hover:text-brand-700 hover:decoration-current"
                >
                  Published on NepJOL
                </a>
              </>
            )}
          </p>
          <nav aria-label="Journal" className="mt-5 flex gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-white hover:text-brand-700"
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </Container>
      </div>
      {children}
    </>
  );
}
