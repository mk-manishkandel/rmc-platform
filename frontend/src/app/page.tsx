import Link from "next/link";
import { ArrowRight, CalendarClock, Mail } from "lucide-react";
import { CallCard, CallStatus, daysUntil } from "@/components/call-for-papers";
import {
  ArticleList,
  EditionCard,
  JournalCard,
} from "@/components/journal-bits";
import { ConferenceCard } from "@/components/conference-bits";
import { ButtonLink, Container } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { RMC, RMC_WORK } from "@/lib/rmc";
import type { EditionSummary, JournalDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

const STEPS = [
  [
    "Submit online",
    "Create an account, add your co-authors and upload the manuscript.",
  ],
  [
    "Editorial check",
    "The editors confirm the paper fits the journal's scope and format.",
  ],
  [
    "Double-blind review",
    "Independent reviewers assess the paper; you may be asked to revise.",
  ],
  [
    "Open access",
    "Accepted papers are published on NepJOL with a DOI, free to read.",
  ],
] as const;

export default async function HomePage() {
  const journals = await api.journals();
  const primary = journals[0];
  const [latest, details, editions, conferences] = await Promise.all([
    primary ? api.articles(primary.slug) : null,
    Promise.all(journals.map((j) => api.journal(j.slug))),
    primary
      ? api.editions(primary.slug)
      : Promise.resolve([] as EditionSummary[]),
    api.conferences().catch(() => []),
  ]);
  // The soonest upcoming conference, or else the latest one held (the list is newest first).
  const nextConference =
    conferences.filter((c) => c.upcoming).at(-1) ?? conferences[0];

  const calls = details.flatMap((j) =>
    j.open_calls.map((call) => ({ journal: j, call })),
  );
  const featured =
    calls.find((c) => c.call.is_accepting_submissions) ?? calls[0];
  const others = calls.filter((c) => c !== featured);
  const issues = editions.filter((e) => e.status === "published");
  const articleTotal = journals.reduce((n, j) => n + j.article_count, 0);
  const current = primary?.latest_edition ?? null;

  return (
    <>
      {/* Hero: who we are on the left, the current issue as a cover on the right */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-brand-50/70 to-white">
        <Container className="grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
          <div>
            <p className="text-sm font-semibold tracking-wide text-brand-700 uppercase">
              Boston International College · Bharatpur, Chitwan
            </p>
            <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight font-semibold text-slate-900 sm:text-5xl">
              Research Management Cell
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
              BIC-RMC builds a research culture among faculty and students. We
              publish the peer-reviewed, open-access{" "}
              {primary ? (
                <Link
                  href={`/journals/${primary.slug}`}
                  className="font-medium text-slate-800 hover:text-brand-700 hover:underline"
                >
                  {primary.name}
                </Link>
              ) : (
                "BIC Journal of Management"
              )}
              , organise national and international conferences, and support
              researchers from first draft to published article.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/submit">
                Submit a paper <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink href="/about" variant="secondary">
                About RMC
              </ButtonLink>
            </div>
          </div>

          {primary && current && (
            <IssueCover
              journal={primary.short_name || primary.name}
              icon={primary.icon}
              issn={primary.issn_online}
              slug={primary.slug}
              edition={current}
            />
          )}
        </Container>

        <Container>
          <dl className="grid grid-cols-2 border-t border-slate-200 py-6 text-sm sm:grid-cols-4">
            {[
              ["Articles published", String(articleTotal)],
              ["Journal issues", String(issues.length)],
              [
                "Conferences held",
                String(conferences.filter((c) => !c.upcoming).length),
              ],
              ["Open access", "CC BY 4.0"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="py-2 sm:border-l sm:border-slate-200 sm:pl-6 sm:first:border-l-0 sm:first:pl-0"
              >
                <dt className="text-slate-500">{label}</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {featured && <CallBand featured={featured} others={others} />}

      <AboutBand />

      {/* Latest research, with the issue list beside it */}
      {primary && latest && (
        <Container className="grid gap-12 py-16 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
          <section aria-labelledby="latest-heading" className="min-w-0">
            <div className="flex items-end justify-between gap-4">
              <h2
                id="latest-heading"
                className="font-serif text-2xl font-semibold text-slate-900"
              >
                Latest research
              </h2>
              <Link
                href={`/journals/${primary.slug}/search`}
                className="text-sm font-medium text-brand-700 hover:underline"
              >
                Search articles →
              </Link>
            </div>
            <ArticleList
              journal={primary.slug}
              articles={latest.results.slice(0, 6)}
              showEdition
            />
          </section>

          <aside aria-labelledby="issues-heading">
            <h2 id="issues-heading" className="font-semibold text-slate-900">
              Issues
            </h2>
            <div className="mt-4 space-y-2">
              {issues.slice(0, 4).map((e) => (
                <EditionCard
                  key={e.slug}
                  journal={primary.slug}
                  edition={e}
                  icon={primary.icon}
                />
              ))}
            </div>
            <Link
              href={`/journals/${primary.slug}/archive`}
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              All issues <ArrowRight className="size-4" aria-hidden />
            </Link>
          </aside>
        </Container>
      )}

      {/* More than one journal: list them all */}
      {journals.length > 1 && (
        <section className="border-t border-slate-200 bg-slate-50">
          <Container className="py-16">
            <h2 className="font-serif text-2xl font-semibold text-slate-900">
              Our journals
            </h2>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              {journals.map((j) => (
                <JournalCard key={j.slug} journal={j} />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Conferences: the next one (or the latest), with a link to the rest */}
      <section
        aria-labelledby="conf-heading"
        className="border-t border-slate-200"
      >
        <Container className="grid items-center gap-10 py-16 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-16">
          <div>
            <h2
              id="conf-heading"
              className="font-serif text-2xl font-semibold text-slate-900"
            >
              Research conferences
            </h2>
            <p className="mt-3 text-slate-600">
              National and international conferences in Bharatpur, where
              researchers present and discuss work in management and the social
              sciences.
            </p>
            <Link
              href="/conferences"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              All {conferences.length} conferences{" "}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          {nextConference && <ConferenceCard conf={nextConference} />}
        </Container>
      </section>

      {/* How publishing works */}
      {/* -mb-20 cancels the footer's top margin so the band meets it. */}
      <section className="-mb-20 bg-brand-900 text-white">
        <Container className="py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h2 className="font-serif text-2xl font-semibold sm:text-3xl">
                Publish with us
              </h2>
              <p className="mt-2 max-w-xl text-brand-100">
                Faculty, students and scholars from any institution are welcome
                to submit. You can follow every step from your dashboard.
              </p>
            </div>
            <ButtonLink
              href="/submit"
              className="bg-white text-brand-800 hover:bg-brand-50"
            >
              Start a submission <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          </div>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t border-white/20 pt-5">
                <span className="font-serif text-3xl text-brand-300">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-brand-100">
                  {text}
                </p>
              </li>
            ))}
          </ol>
          {primary && (
            <p className="mt-10 text-sm text-brand-200">
              Read the{" "}
              <Link
                href={`/journals/${primary.slug}/submit`}
                className="font-medium text-white underline underline-offset-2"
              >
                submission guidelines
              </Link>{" "}
              before you start.
            </p>
          )}
        </Container>
      </section>
    </>
  );
}

/** The current issue drawn as a journal cover. */
function IssueCover({
  journal,
  icon,
  issn,
  slug,
  edition,
}: {
  journal: string;
  icon: string | null;
  issn: string;
  slug: string;
  edition: EditionSummary;
}) {
  return (
    <Link
      href={`/journals/${slug}/issues/${edition.slug}`}
      className="group relative mx-auto block w-full max-w-sm overflow-hidden rounded-lg bg-brand-900 p-8 text-white shadow-xl ring-1 ring-brand-900/10 transition-transform hover:-translate-y-1 lg:mx-0"
      aria-label={`Current issue: ${edition.title}`}
    >
      <div
        className="absolute inset-y-0 left-0 w-2 bg-accent-500"
        aria-hidden
      />
      <div className="flex items-start justify-between gap-4">
        <p className="text-xs font-semibold tracking-[0.2em] text-brand-200 uppercase">
          Current issue
        </p>
        {icon && (
          <span className="grid size-14 shrink-0 place-items-center rounded-md bg-white p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded SVG mark */}
            <img src={icon} alt="" className="size-full object-contain" />
          </span>
        )}
      </div>
      <p className="mt-4 font-serif text-3xl leading-tight font-semibold">
        {journal}
      </p>
      <div className="mt-3 h-px w-16 bg-white/40" aria-hidden />
      <p className="mt-3 font-serif text-xl text-brand-100">{edition.title}</p>
      {edition.theme && (
        <p className="mt-2 text-sm text-brand-200">{edition.theme}</p>
      )}
      <dl className="mt-16 grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-brand-300">Articles</dt>
          <dd className="font-medium">{edition.article_count}</dd>
        </div>
        <div>
          <dt className="text-brand-300">Published</dt>
          <dd className="font-medium">{formatDate(edition.published_at)}</dd>
        </div>
      </dl>
      <div className="mt-8 flex items-center justify-between border-t border-white/15 pt-4 text-sm">
        <span className="text-brand-200">{issn && `ISSN ${issn}`}</span>
        <span className="inline-flex items-center gap-1 font-medium">
          Read{" "}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}

type CallItem = { journal: JournalDetail; call: EditionSummary };

/** The open call, given room to breathe, with any other calls beside it. */
function CallBand({
  featured,
  others,
}: {
  featured: CallItem;
  others: CallItem[];
}) {
  const { journal, call } = featured;
  const days = call.cfp_closes_at ? daysUntil(call.cfp_closes_at) : null;
  const manyJournals =
    new Set([featured, ...others].map((c) => c.journal.slug)).size > 1;
  return (
    <section
      aria-labelledby="cfp-heading"
      className="border-b border-slate-200"
    >
      <Container className="py-16">
        <h2
          id="cfp-heading"
          className="font-serif text-2xl font-semibold text-slate-900"
        >
          Call for papers
        </h2>
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <article className="grid overflow-hidden rounded-xl border border-brand-200 bg-brand-50/50 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <div className="p-6 sm:p-8">
              <CallStatus call={call} />
              <p className="mt-3 text-sm text-slate-500">{journal.name}</p>
              <h3 className="mt-1 font-serif text-2xl leading-snug font-semibold text-slate-900">
                {call.title}
              </h3>
              {call.theme && (
                <p className="mt-2 text-slate-700">Theme: {call.theme}</p>
              )}
              {call.cfp_closes_at && (
                <p className="mt-4 flex items-center gap-2 text-sm text-slate-700">
                  <CalendarClock
                    className="size-4 text-slate-400"
                    aria-hidden
                  />
                  Deadline{" "}
                  <span className="font-medium text-slate-900">
                    {formatDate(call.cfp_closes_at)}
                  </span>
                </p>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                {call.is_accepting_submissions && (
                  <ButtonLink
                    href={`/submit?journal=${journal.slug}&call=${call.slug}`}
                  >
                    Submit a paper
                  </ButtonLink>
                )}
                <ButtonLink
                  href={`/journals/${journal.slug}/submit`}
                  variant="secondary"
                >
                  Guidelines
                </ButtonLink>
              </div>
            </div>
            {call.is_accepting_submissions && days !== null && days > 0 && (
              <div className="flex flex-col items-center justify-center border-t border-brand-200 bg-brand-700 p-6 text-center text-white sm:border-t-0 sm:border-l">
                <span className="font-serif text-5xl font-semibold">
                  {days}
                </span>
                <span className="mt-1 text-sm text-brand-100">
                  day{days === 1 ? "" : "s"} left to submit
                </span>
              </div>
            )}
          </article>
          {others.length > 0 && (
            <div className="space-y-4">
              {others.map(({ journal: j, call: c }) => (
                <CallCard
                  key={`${j.slug}-${c.slug}`}
                  journal={j.slug}
                  journalName={manyJournals ? j.name : undefined}
                  call={c}
                />
              ))}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

/** Who the cell is and what it does, linking to the full About page. */
function AboutBand() {
  const [headName, headRole, headPosition] = RMC[0];
  return (
    <section
      aria-labelledby="about-heading"
      className="border-b border-slate-200 bg-slate-50"
    >
      <Container className="grid gap-10 py-20 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-16">
        <div className="flex flex-col">
          <p className="text-sm font-semibold tracking-wide text-brand-700 uppercase">
            Who we are
          </p>
          <h2
            id="about-heading"
            className="mt-3 font-serif text-3xl leading-tight font-semibold text-slate-900"
          >
            A research culture for the whole college
          </h2>
          <p className="mt-4 leading-relaxed text-slate-600">
            Boston International College set up the Research Management Cell
            (BIC-RMC) to bring research into teaching and raise the college to
            global standards of scholarship. The cell follows the guidelines of
            the University Grants Commission and Pokhara University.
          </p>

          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {headRole} of the cell
            </p>
            <p className="mt-1 font-semibold text-slate-900">{headName}</p>
            <p className="text-sm text-slate-600">
              {headPosition}, Boston International College
            </p>
            <a
              href="mailto:research@bostoncollege.edu.np"
              className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline"
            >
              <Mail className="size-4" aria-hidden />
              research@bostoncollege.edu.np
            </a>
          </div>

          <Link
            href="/about"
            className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
          >
            Meet the team and research committee{" "}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <ul className="grid content-start gap-4 md:grid-cols-2">
          {RMC_WORK.map(({ icon: Icon, title, text, href }) => {
            const body = (
              <>
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-col">
                  <h3 className="font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {text}
                  </p>
                  {href && (
                    <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium text-brand-700">
                      Explore{" "}
                      <ArrowRight
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  )}
                </div>
              </>
            );
            const card =
              "flex h-full gap-4 rounded-xl border border-slate-200 bg-white p-6";
            return (
              <li key={title}>
                {href ? (
                  <Link
                    href={href}
                    className={`group ${card} transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={card}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
