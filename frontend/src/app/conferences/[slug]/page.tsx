import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { Avatar, PersonCard } from "@/components/conference-bits";
import { Container } from "@/components/ui";
import { CONFERENCES, conferenceBySlug, photoUrl } from "@/lib/conferences";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return CONFERENCES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = conferenceBySlug((await params).slug);
  if (!c) return {};
  return {
    title: `${c.short}: ${c.name}`,
    description: `${c.edition}, ${c.dates}, ${c.venue}. ${c.summary[0]}`,
  };
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24">
      <h2
        id={`${id}-heading`}
        className="font-serif text-2xl font-semibold text-slate-900"
      >
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function ConferencePage({ params }: Props) {
  const conf = conferenceBySlug((await params).slug);
  if (!conf) notFound();
  const i = CONFERENCES.indexOf(conf);
  const newer = CONFERENCES[i - 1];
  const older = CONFERENCES[i + 1];

  const toc = [
    ["overview", "Overview"],
    ["speakers", conf.plenaryTitle],
    conf.sessions && ["programme", "Programme"],
    conf.committees && ["committees", "Committees"],
    conf.photos && ["photos", "Photos"],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <section className="border-b border-slate-200 bg-gradient-to-b from-brand-50/70 to-white">
        <Container className="py-12 sm:py-16">
          <Link
            href="/conferences"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden /> All conferences
          </Link>
          <p className="mt-6 text-sm font-semibold tracking-wide text-brand-700 uppercase">
            {conf.edition} · {conf.short}
          </p>
          <h1 className="mt-3 max-w-4xl font-serif text-3xl leading-tight font-semibold text-slate-900 sm:text-5xl">
            {conf.name}
          </h1>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-slate-600">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="size-5 text-brand-600" aria-hidden />
              {conf.dates}
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="size-5 text-brand-600" aria-hidden />
              {conf.venue}
            </span>
          </p>
          <dl className="mt-10 grid grid-cols-2 border-t border-slate-200 pt-6 sm:grid-cols-4">
            {conf.stats.map(([value, label]) => (
              <div
                key={label}
                className="py-2 sm:border-l sm:border-slate-200 sm:pl-6 sm:first:border-l-0 sm:first:pl-0"
              >
                <dt className="text-sm text-slate-500">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold text-slate-900">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <Container className="grid gap-10 py-12 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-16">
        <nav
          aria-label="On this page"
          className="hidden lg:sticky lg:top-24 lg:block lg:self-start"
        >
          <p className="px-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            On this page
          </p>
          <ul className="mt-2 space-y-0.5">
            {toc.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-14">
          <Section id="overview" title="Overview">
            <div className="space-y-4 leading-relaxed text-slate-700">
              {conf.summary.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                  Theme
                </h3>
                <p className="mt-2 font-serif text-lg font-semibold text-slate-900">
                  {conf.theme}
                </p>
                <p className="mt-3 text-sm text-slate-600">{conf.support}.</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                  Objectives
                </h3>
                <ul className="mt-2 space-y-2 text-sm text-slate-700">
                  {conf.objectives.map((o) => (
                    <li key={o} className="flex gap-2">
                      <span
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-500"
                        aria-hidden
                      />
                      {o}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {conf.topics && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                  Research areas
                </h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {conf.topics.map((t) => (
                    <li
                      key={t}
                      className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          <Section id="speakers" title={conf.plenaryTitle}>
            <div className="grid gap-3 sm:grid-cols-2">
              {conf.plenary.map((p) => (
                <PersonCard key={p.name} person={p} />
              ))}
            </div>
          </Section>

          {conf.sessions && (
            <Section id="programme" title="Programme">
              <p className="text-slate-600">
                {conf.sessions.length} parallel technical sessions over two
                days. Select a session to see its papers.
              </p>
              <div className="mt-5 space-y-3">
                {conf.sessions.map((s) => (
                  <details
                    key={s.number}
                    className="group rounded-xl border border-slate-200 bg-white open:shadow-sm"
                  >
                    <summary className="flex cursor-pointer list-none items-start gap-4 p-5 [&::-webkit-details-marker]:hidden">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-sm font-semibold text-brand-800">
                        {s.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-slate-900">
                          {s.title}
                        </span>
                        <span className="mt-0.5 block text-sm text-slate-500">
                          {s.when} · {s.room} · {s.papers.length} papers
                        </span>
                      </span>
                      <ArrowRight
                        className="mt-2 size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                    </summary>
                    <div className="border-t border-slate-100 px-5 pt-4 pb-5">
                      <p className="text-sm text-slate-600">
                        Chair:{" "}
                        <span className="font-medium text-slate-800">
                          {s.chair}
                        </span>{" "}
                        · Moderator:{" "}
                        <span className="font-medium text-slate-800">
                          {s.moderator}
                        </span>
                      </p>
                      <ol className="mt-4 divide-y divide-slate-100">
                        {s.papers.map(([author, title]) => (
                          <li
                            key={title}
                            className="py-2.5 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-4"
                          >
                            <span className="text-sm text-slate-500">
                              {author}
                            </span>
                            <span className="block text-slate-900">
                              {title}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </details>
                ))}
              </div>

              {conf.panel && (
                <div className="mt-8 rounded-2xl bg-slate-50 p-6">
                  <p className="text-sm font-semibold tracking-wide text-brand-700 uppercase">
                    Panel discussion
                  </p>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-slate-900">
                    {conf.panel.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">
                    {conf.panel.text} Moderated by {conf.panel.moderator}.
                  </p>
                  <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                    {conf.panel.members.map((m) => (
                      <li key={m.name} className="flex items-center gap-3">
                        <Avatar person={m} />
                        <span>
                          <span className="block font-medium text-slate-900">
                            {m.name}
                          </span>
                          <span className="block text-sm text-slate-500">
                            {m.affiliation}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Section>
          )}

          {conf.committees && (
            <Section id="committees" title="Committees">
              <div className="space-y-8">
                {conf.committees.map((c) => (
                  <div key={c.title}>
                    <h3 className="font-semibold text-slate-900">{c.title}</h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {c.members.map((m) => (
                        <PersonCard key={m.name} person={m} />
                      ))}
                    </div>
                  </div>
                ))}
                {conf.team && (
                  <p className="text-sm text-slate-600">{conf.team}</p>
                )}
              </div>
            </Section>
          )}

          {conf.photos && (
            <Section id="photos" title="Photos">
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {conf.photos.map((p, n) => (
                  <li key={p}>
                    <a
                      href={photoUrl(p)}
                      target="_blank"
                      rel="noopener"
                      className="block overflow-hidden rounded-xl bg-slate-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP from media */}
                      <img
                        src={photoUrl(p)}
                        alt={`${conf.short}, photo ${n + 1}`}
                        width={1280}
                        height={853}
                        loading="lazy"
                        className="aspect-[3/2] w-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <nav
            aria-label="Other conferences"
            className="grid gap-4 border-t border-slate-200 pt-8 sm:grid-cols-2"
          >
            {older ? (
              <Link
                href={`/conferences/${older.slug}`}
                className="group rounded-xl p-4 hover:bg-slate-50"
              >
                <span className="text-sm text-slate-500">← Earlier</span>
                <span className="mt-1 block font-medium text-slate-900 group-hover:text-brand-800">
                  {older.short}: {older.name}
                </span>
              </Link>
            ) : (
              <span />
            )}
            {newer && (
              <Link
                href={`/conferences/${newer.slug}`}
                className="group rounded-xl p-4 text-right hover:bg-slate-50"
              >
                <span className="text-sm text-slate-500">Later →</span>
                <span className="mt-1 block font-medium text-slate-900 group-hover:text-brand-800">
                  {newer.short}: {newer.name}
                </span>
              </Link>
            )}
          </nav>
          <p className="text-xs text-slate-400">
            Source:{" "}
            <a href={conf.source} className="hover:underline" rel="noopener">
              Boston International College website
            </a>
          </p>
        </div>
      </Container>
    </>
  );
}
