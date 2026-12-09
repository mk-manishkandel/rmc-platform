"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  FilePlus2,
  Inbox,
  Megaphone,
  Settings,
} from "lucide-react";
import { NEXT_STEP, StatusBadge } from "@/components/submissions/status";
import { Alert, ButtonLink, Container } from "@/components/ui";
import { DashboardSkeleton } from "@/components/skeleton";
import { api, goToLogin } from "@/lib/client";
import { cn, formatDate } from "@/lib/format";
import {
  REG_NEXT,
  REG_TONE,
  type RegistrationSummary,
} from "@/lib/registrations";
import type { ConferenceSummary } from "@/lib/conferences";
import type { Journal, JournalDetail, SubmissionSummary } from "@/lib/types";

/** Something the user can take part in now: a journal call or a conference. */
type Opening = {
  key: string;
  kind: "Call for papers" | "Conference";
  title: string;
  where: string;
  when: string;
  href: string;
  action: string;
};

async function loadOpenings(): Promise<Opening[]> {
  const [js, cs] = await Promise.all([
    api<Journal[]>("GET", "/journals/"),
    api<ConferenceSummary[]>("GET", "/conferences/"),
  ]);
  const details = js.ok
    ? await Promise.all(
        js.data.map((j) => api<JournalDetail>("GET", `/journals/${j.slug}/`)),
      )
    : [];
  const calls: Opening[] = details.flatMap((d) =>
    d.ok
      ? d.data.open_calls
          .filter((c) => c.is_accepting_submissions)
          .map((c) => ({
            key: `call-${d.data.slug}-${c.slug}`,
            kind: "Call for papers" as const,
            title: c.theme || c.title,
            where: d.data.short_name || d.data.name,
            when: c.cfp_closes_at
              ? `Deadline ${formatDate(c.cfp_closes_at)}`
              : "Open now",
            href: `/submit?journal=${d.data.slug}&call=${c.slug}`,
            action: "Submit a paper",
          }))
      : [],
  );
  const confs: Opening[] = cs.ok
    ? cs.data
        .filter((c) => c.upcoming && c.registrationOpen)
        .reverse()
        .map((c) => ({
          key: `conf-${c.slug}`,
          kind: "Conference" as const,
          title: c.name,
          where: c.short,
          when: c.dates.replace(/ \(.*\)$/, ""),
          href: `/conferences/${c.slug}/register`,
          action: "Register / submit abstract",
        }))
    : [];
  return [...confs, ...calls];
}

type Me = {
  given_name: string;
  full_name: string;
  email: string;
  affiliation: string;
  is_staff: boolean;
};

export default function DashboardPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [subs, setSubs] = useState<SubmissionSummary[] | null>(null);
  const [regs, setRegs] = useState<RegistrationSummary[]>([]);
  const [openings, setOpenings] = useState<Opening[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const [m, s, r] = await Promise.all([
        api<Me>("GET", "/me/"),
        api<SubmissionSummary[]>("GET", "/submissions/"),
        api<RegistrationSummary[]>("GET", "/registrations/"),
      ]);
      if (r.ok) setRegs(r.data);
      loadOpenings().then(setOpenings);
      if (!m.ok && (m.status === 401 || m.status === 403)) return goToLogin();
      if (m.ok) setMe(m.data);
      if (s.ok) setSubs(s.data);
      else setError(s.error);
    })();
  }, []);

  if (!me || (!subs && !error)) {
    return <DashboardSkeleton />;
  }

  // Drafts are listed in the table; only the latest one gets a reminder here.
  const latestDraft = (subs ?? [])
    .filter((s) => s.status === "draft")
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  const needsAction = [
    ...(subs ?? []).filter((s) => s.status !== "draft" && NEXT_STEP[s.status]),
    ...(latestDraft ? [latestDraft] : []),
  ];

  const registered = new Set(
    regs.filter((r) => r.active).map((r) => `conf-${r.conferenceSlug}`),
  );
  const open = openings.filter((o) => !registered.has(o.key));

  return (
    <Container className="py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">
            Welcome, {me.given_name || me.full_name}
          </h1>
          <p className="mt-1 text-slate-600">
            {me.email}
            {me.affiliation && ` · ${me.affiliation}`}
          </p>
        </div>
        <div className="flex gap-2">
          {me.is_staff && (
            <a
              href="/admin/"
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              <Settings className="size-4" aria-hidden /> Admin panel
            </a>
          )}
          <ButtonLink href="/submit">
            <FilePlus2 className="size-4" aria-hidden /> New submission
          </ButtonLink>
        </div>
      </div>

      {regs.some((r) => REG_NEXT[r.status]) && (
        <div className="mt-8 space-y-2">
          {regs
            .filter((r) => REG_NEXT[r.status])
            .map((r) => (
              <Link
                key={r.id}
                href={`/dashboard/registrations/${r.id}`}
                className="flex items-center justify-between gap-4 rounded-lg border border-orange-200 bg-orange-50/60 px-4 py-3 text-sm hover:bg-orange-50"
              >
                <span>
                  <span className="font-medium text-slate-900">
                    {r.conference} · {r.reference}
                  </span>
                  <span className="block text-slate-700">
                    {REG_NEXT[r.status]}
                  </span>
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-slate-500"
                  aria-hidden
                />
              </Link>
            ))}
        </div>
      )}

      {open.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold text-slate-900">Open now</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {open.map((o) => (
              <Link
                key={o.key}
                href={o.href}
                className="group flex flex-col rounded-xl border border-slate-200 p-5 transition-colors hover:border-brand-300 hover:bg-brand-50/30"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                  {o.kind === "Conference" ? (
                    <CalendarDays className="size-3.5" aria-hidden />
                  ) : (
                    <Megaphone className="size-3.5" aria-hidden />
                  )}
                  {o.kind} · {o.where}
                </span>
                <span className="mt-2 font-medium text-slate-900 group-hover:text-brand-800">
                  {o.title}
                </span>
                <span className="mt-1 text-sm text-slate-600">{o.when}</span>
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium text-brand-700">
                  {o.action}
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Link
        href="/dashboard/publications"
        className="group mt-10 flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-5 transition-colors hover:border-brand-300 hover:bg-brand-50/30"
      >
        <span className="flex items-start gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <BookOpenCheck className="size-5" aria-hidden />
          </span>
          <span>
            <span className="font-medium text-slate-900 group-hover:text-brand-800">
              My publications
            </span>
            <span className="block text-sm text-slate-600">
              Published a paper elsewhere? Add it to the student & faculty
              publications page.
            </span>
          </span>
        </span>
        <ArrowRight
          className="size-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </Link>

      {regs.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold text-slate-900">
            My conference registrations
          </h2>
          <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
            {regs.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/dashboard/registrations/${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-slate-50/60"
                >
                  <span className="min-w-0">
                    <span className="font-medium text-slate-900">
                      {r.title || r.category}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {r.conference} · {r.reference} · {r.category}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-medium",
                      REG_TONE[r.status],
                    )}
                  >
                    {r.statusLabel}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {needsAction.length > 0 && (
        <div className="mt-8 space-y-2">
          {needsAction.map((s) => (
            <Link
              key={s.id}
              href={`/dashboard/submissions/${s.id}`}
              className="flex items-center justify-between gap-4 rounded-lg border border-orange-200 bg-orange-50/60 px-4 py-3 text-sm hover:bg-orange-50"
            >
              <span>
                <span className="font-medium text-slate-900">
                  {s.reference_code ?? "Continue your draft"}:{" "}
                  {s.title || "Untitled draft"}
                </span>
                <span className="block text-slate-700">
                  {s.status === "draft"
                    ? `Last saved ${formatDate(s.updated_at)}. Pick up where you left off.`
                    : NEXT_STEP[s.status]}
                </span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-slate-500"
                aria-hidden
              />
            </Link>
          ))}
        </div>
      )}

      <section className="mt-10">
        <h2 className="font-semibold text-slate-900">My submissions</h2>
        {error && (
          <div className="mt-3">
            <Alert tone="error">{error}</Alert>
          </div>
        )}
        {subs && subs.length === 0 && (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center">
            <Inbox className="mx-auto size-8 text-slate-400" aria-hidden />
            <p className="mt-3 font-medium text-slate-900">
              No submissions yet
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Submit your paper online and follow it through review to
              publication.
            </p>
            <ButtonLink href="/submit" className="mt-5">
              Start a submission
            </ButtonLink>
          </div>
        )}
        {subs && subs.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Submission</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">
                    Journal / call
                  </th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">
                    Submitted
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subs.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/submissions/${s.id}`}
                        className="font-medium text-slate-900 hover:text-brand-700"
                      >
                        {s.title || "Untitled draft"}
                      </Link>
                      <span className="block text-xs text-slate-500">
                        {s.reference_code ??
                          `Draft · last saved ${formatDate(s.updated_at)}`}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                      {s.journal.short_name}
                      <span className="block text-xs text-slate-500">
                        {s.call?.title ?? "General submission"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} label={s.status_label} />
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                      {s.submitted_at ? formatDate(s.submitted_at) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Container>
  );
}
