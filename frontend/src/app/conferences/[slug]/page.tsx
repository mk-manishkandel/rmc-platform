import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ClipboardPen,
  ExternalLink,
  FileText,
  MapPin,
} from "lucide-react";
import { Avatar, PersonCard } from "@/components/conference-bits";
import { ButtonLink, Container } from "@/components/ui";
import { api } from "@/lib/api";
import { type Session, photoUrl } from "@/lib/conferences";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await api.conference((await params).slug);
  return {
    title: `${c.short}: ${c.name}`,
    description: `${c.edition}, ${c.dates}, ${c.venue}. ${c.summary[0]}`,
  };
}

function groupBy<T>(items: T[], key: (t: T) => string): [string, T[]][] {
  const out = new Map<string, T[]>();
  for (const t of items) out.set(key(t), [...(out.get(key(t)) ?? []), t]);
  return [...out];
}

function SessionCard({ s }: { s: Session }) {
  return (
    <details className="group rounded-xl border border-slate-200 bg-white open:shadow-sm">
      <summary className="flex cursor-pointer list-none items-start gap-4 p-5 [&::-webkit-details-marker]:hidden">
        <span className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 px-2 text-sm font-semibold text-brand-800">
          {s.number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">
            {s.title}
            {s.online && (
              <span className="ml-2 inline-flex translate-y-[-1px] items-center rounded-full bg-sky-50 px-2 py-0.5 align-middle text-xs font-medium text-sky-700">
                Online
              </span>
            )}
          </span>
          <span className="mt-0.5 block text-sm text-slate-500">
            {s.room} · {s.papers.length} papers
          </span>
        </span>
        <ArrowRight
          className="mt-2 size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-90"
          aria-hidden
        />
      </summary>
      <div className="border-t border-slate-100 px-5 pt-4 pb-5">
        <p className="text-sm text-slate-600">
          Chair: <span className="font-medium text-slate-800">{s.chair}</span> ·
          Moderator:{" "}
          <span className="font-medium text-slate-800">{s.moderator}</span>
        </p>
        <ol className="mt-4 divide-y divide-slate-100">
          {s.papers.map(([authors, title, id, presenter, country]) => (
            <li
              key={(id ?? "") + title}
              className="py-2.5 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-4"
            >
              <span className="text-sm text-slate-500">
                {id && (
                  <span className="mr-1.5 font-mono text-xs text-slate-400">
                    {id}
                  </span>
                )}
                {presenter ? (
                  <span className="font-medium text-slate-700">
                    {presenter}
                  </span>
                ) : (
                  authors
                )}
                {country && (
                  <span className="block text-xs text-slate-400">
                    {country}
                  </span>
                )}
              </span>
              <span className="block text-slate-900">
                {title}
                {presenter && authors && authors !== presenter && (
                  <span className="mt-0.5 block text-sm text-slate-500">
                    {authors}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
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
  const { slug } = await params;
  const [conf, all] = await Promise.all([
    api.conference(slug),
    api.conferences(),
  ]);
  const i = all.findIndex((c) => c.slug === slug);
  const newer = i > 0 ? all[i - 1] : undefined;
  const older = i >= 0 ? all[i + 1] : undefined;
  const hasSpeakers = conf.plenary.length > 0 || !!conf.guests;

  const toc = [
    ["overview", "Overview"],
    conf.materials && ["documents", "Proceedings"],
    hasSpeakers && ["speakers", conf.plenaryTitle],
    conf.program && ["programme", "Programme"],
    conf.sessions && ["sessions", "Technical sessions"],
    conf.panels && [
      "panels",
      conf.panels.length > 1 ? "Panel discussions" : "Panel discussion",
    ],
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
          {conf.registrationOpen && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <ButtonLink href={`/conferences/${conf.slug}/register`}>
                <ClipboardPen className="size-4" aria-hidden /> Register /
                submit abstract
              </ButtonLink>
              <span className="text-sm text-slate-600">
                Registration is open.
              </span>
            </div>
          )}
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
          {conf.materials && (
            <div className="mt-8 border-t border-slate-200 pt-6">
              <p className="px-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Documents
              </p>
              <ul className="mt-2 space-y-0.5">
                {conf.materials.map((m) => (
                  <li key={m.href}>
                    <a
                      href={m.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-2 rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <FileText
                        className="mt-0.5 size-4 shrink-0 text-brand-600"
                        aria-hidden
                      />
                      {m.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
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
                {conf.support && (
                  <p className="mt-3 text-sm text-slate-600">
                    {conf.support.replace(/\.$/, "")}.
                  </p>
                )}
              </div>
              {conf.objectives.length > 0 && (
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
              )}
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

          {conf.materials && (
            <Section id="documents" title="Proceedings and documents">
              <ul className="grid gap-4 sm:grid-cols-2">
                {conf.materials.map((m) => (
                  <li key={m.href}>
                    <a
                      href={m.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex h-full gap-4 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
                    >
                      <span className="flex h-14 w-11 shrink-0 flex-col items-center justify-center rounded-md bg-brand-700 text-white shadow-sm">
                        <FileText className="size-5" aria-hidden />
                        <span className="mt-0.5 text-[10px] font-semibold tracking-wide">
                          PDF
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-slate-900 group-hover:text-brand-800">
                          {m.label}
                        </span>
                        {m.note && (
                          <span className="mt-1 block text-sm text-slate-600">
                            {m.note}
                          </span>
                        )}
                        <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700">
                          Open PDF{" "}
                          <ExternalLink className="size-3.5" aria-hidden />
                          <span className="sr-only">(opens in a new tab)</span>
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              {conf.materials.some((m) =>
                m.href.includes("bostoncollege.edu.np"),
              ) && (
                <p className="mt-3 text-xs text-slate-500">
                  Published on the Boston International College website.
                </p>
              )}
            </Section>
          )}

          {hasSpeakers && (
            <Section id="speakers" title={conf.plenaryTitle}>
              {conf.guests && (
                <div className="mb-8">
                  <h3 className="font-semibold text-slate-900">
                    Opening Session guests
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {conf.guests.map((p) => (
                      <PersonCard key={p.name} person={p} />
                    ))}
                  </div>
                </div>
              )}
              {conf.guests && conf.plenary.length > 0 && (
                <h3 className="mb-3 font-semibold text-slate-900">
                  {conf.plenaryTitle}
                </h3>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {conf.plenary.map((p) => (
                  <PersonCard key={p.name + p.role} person={p} />
                ))}
              </div>
            </Section>
          )}

          {conf.program && (
            <Section id="programme" title="Programme">
              <div className="grid gap-6 xl:grid-cols-2">
                {conf.program.map((d) => (
                  <div
                    key={d.day}
                    className="overflow-hidden rounded-xl border border-slate-200"
                  >
                    <h3 className="bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900">
                      {d.day}
                    </h3>
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-slate-100">
                        {d.items.map(([time, item, who]) => (
                          <tr key={time + item} className="align-top">
                            <td className="w-28 px-4 py-2.5 whitespace-nowrap text-slate-500 tabular-nums">
                              {time}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-900">
                              {item}
                              {who && (
                                <span className="block text-slate-500">
                                  {who}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {conf.sessions && (
            <Section id="sessions" title="Technical sessions">
              <p className="text-slate-600">
                {conf.sessions.reduce((n, s) => n + s.papers.length, 0)} papers
                in {conf.sessions.length} parallel sessions
                {conf.sessions.some((s) => s.online) &&
                  `, ${conf.sessions.filter((s) => s.online).length} of them online`}
                . Select a session to see its papers.
              </p>
              {groupBy(conf.sessions, (s) => s.when).map(([when, list]) => (
                <div key={when} className="mt-6">
                  <h3 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                    {when}
                  </h3>
                  <div className="mt-3 space-y-3">
                    {list.map((s) => (
                      <SessionCard key={s.number} s={s} />
                    ))}
                  </div>
                </div>
              ))}
            </Section>
          )}

          {conf.panels && (
            <Section
              id="panels"
              title={
                conf.panels.length > 1
                  ? "Panel discussions"
                  : "Panel discussion"
              }
            >
              <div className="space-y-6">
                {conf.panels.map((panel) => (
                  <div
                    key={panel.title}
                    className="rounded-2xl bg-slate-50 p-6"
                  >
                    <p className="text-sm font-medium text-brand-700">
                      {panel.when}
                    </p>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-slate-900">
                      {panel.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600">
                      {panel.text && `${panel.text} `}Moderated by{" "}
                      {panel.moderator}.
                    </p>
                    <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                      {panel.members.map((m) => (
                        <li key={m.name} className="flex items-center gap-3">
                          <Avatar person={m} />
                          <span>
                            <span className="block font-medium text-slate-900">
                              {m.name}
                            </span>
                            {m.affiliation && (
                              <span className="block text-sm text-slate-500">
                                {m.affiliation}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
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
              <ul className="columns-2 gap-3 md:columns-3">
                {conf.photos.map((p, n) => (
                  <li key={p} className="mb-3 break-inside-avoid">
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
                        loading="lazy"
                        className="h-auto w-full transition-transform duration-300 hover:scale-105"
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
          {conf.source && (
            <p className="text-xs text-slate-400">
              Source:{" "}
              <a href={conf.source} className="hover:underline" rel="noopener">
                Boston International College website
              </a>
            </p>
          )}
        </div>
      </Container>
    </>
  );
}
