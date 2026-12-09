"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, FileText, LogIn } from "lucide-react";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { auth } from "@/lib/auth";
import { api, goToLogin } from "@/lib/client";
import { cn, formatDate } from "@/lib/format";
import type { Submission, SubmissionSummary } from "@/lib/types";

export type JournalChoice = {
  slug: string;
  name: string;
  rolling: boolean;
  calls: {
    slug: string;
    title: string;
    theme: string;
    closes: string | null;
  }[];
};

type Option = {
  journal: string;
  call: string;
  title: string;
  detail: string;
  closes: string | null;
};

export function StartSubmission({
  journals,
  initialJournal,
  initialCall,
}: {
  journals: JournalChoice[];
  initialJournal?: string;
  initialCall?: string;
}) {
  const router = useRouter();
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const options: Option[] = journals.flatMap((j) => [
    ...j.calls.map((c) => ({
      journal: j.slug,
      call: c.slug,
      title: c.title,
      detail: [j.name, c.theme].filter(Boolean).join(" · "),
      closes: c.closes,
    })),
    ...(j.rolling
      ? [
          {
            journal: j.slug,
            call: "",
            title: `General submission to ${j.name}`,
            detail:
              "Not tied to a call. The editors place accepted papers in a regular issue.",
            closes: null,
          },
        ]
      : []),
  ]);
  const initial =
    options.find(
      (o) => o.journal === initialJournal && o.call === (initialCall ?? ""),
    ) ??
    options.find((o) => o.journal === initialJournal) ??
    options[0];
  const [choice, setChoice] = useState<Option | undefined>(initial);

  const [drafts, setDrafts] = useState<SubmissionSummary[]>([]);

  useEffect(() => {
    auth.session().then(async (r) => {
      setLoggedIn(r.ok);
      if (!r.ok) return;
      const s = await api<SubmissionSummary[]>("GET", "/submissions/");
      if (s.ok)
        setDrafts(
          s.data
            .filter((d) => d.status === "draft")
            .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
        );
    });
  }, []);

  async function start() {
    if (!choice) return;
    setBusy(true);
    setError("");
    const r = await api<Submission>("POST", "/submissions/", {
      journal_slug: choice.journal,
      call_slug: choice.call || null,
    });
    if (r.ok) {
      router.push(`/dashboard/submissions/${r.data.id}`);
      return;
    }
    if (r.status === 401 || r.status === 403) return goToLogin();
    setError(r.error);
    setBusy(false);
  }

  if (options.length === 0) {
    return (
      <Alert>
        No journal is accepting submissions at the moment. Please check back
        later.
      </Alert>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-10">
        {drafts.length > 0 && (
          <section aria-labelledby="drafts-heading">
            <h2 id="drafts-heading" className="font-semibold text-slate-900">
              Continue where you left off
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Your work is saved. Pick up a draft instead of starting again.
            </p>
            <ul className="mt-4 space-y-2">
              {drafts.slice(0, 3).map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/dashboard/submissions/${d.id}`}
                    className="flex items-center gap-4 rounded-xl border border-slate-200 p-4 hover:border-brand-600 hover:bg-brand-50/40"
                  >
                    <FileText
                      className="size-5 shrink-0 text-slate-400"
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-slate-900">
                        {d.title || "Untitled draft"}
                      </span>
                      <span className="block text-sm text-slate-600">
                        {[
                          d.journal.short_name || d.journal.name,
                          d.call?.title ?? "General submission",
                        ].join(" · ")}
                        {" · "}last saved {formatDate(d.updated_at)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand-700">
                      Continue <ArrowRight className="size-4" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {drafts.length > 3 && (
              <Link
                href="/dashboard"
                className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline"
              >
                See all {drafts.length} drafts in your dashboard
              </Link>
            )}
          </section>
        )}
        <fieldset>
          <legend className="font-semibold text-slate-900">
            {drafts.length > 0 ? "Or start a new submission" : "Submit to"}
          </legend>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {options.map((o) => {
              const selected =
                choice?.journal === o.journal && choice?.call === o.call;
              return (
                <label
                  key={`${o.journal}-${o.call}`}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors",
                    selected
                      ? "border-brand-600 bg-brand-50/60 ring-1 ring-brand-600"
                      : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <input
                    type="radio"
                    name="target"
                    className="mt-1 accent-brand-700"
                    checked={selected}
                    onChange={() => setChoice(o)}
                  />
                  <span>
                    <span className="block font-medium text-slate-900">
                      {o.title}
                    </span>
                    <span className="mt-0.5 block text-sm text-slate-600">
                      {o.detail}
                    </span>
                    {o.closes && (
                      <span className="mt-2 flex items-center gap-1.5 text-sm text-slate-700">
                        <CalendarClock
                          className="size-4 text-slate-400"
                          aria-hidden
                        />
                        Deadline {formatDate(o.closes)}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>

      <aside className="h-fit rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900">What you will need</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          <li>A title of at most 12 words</li>
          <li>An abstract of 150–250 words and 4–6 keywords</li>
          <li>Names, emails and affiliations of all authors</li>
          <li>
            The manuscript (5,000–7,000 words, APA 7th edition) without author
            names, for double-blind review
          </li>
          <li>A title page with author names and affiliations</li>
          <li>A conflict-of-interest statement</li>
        </ul>
        {error && (
          <div className="mt-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}
        {loggedIn === false ? (
          <div className="mt-5 space-y-2">
            <p className="text-sm text-slate-600">
              Log in or create a free account to submit.
            </p>
            <Button className="w-full" onClick={() => goToLogin()}>
              <LogIn className="size-4" aria-hidden /> Log in to continue
            </Button>
            <ButtonLink href="/register" variant="secondary" className="w-full">
              Create an account
            </ButtonLink>
          </div>
        ) : (
          <Button
            className="mt-5 w-full"
            onClick={start}
            disabled={busy || !choice || loggedIn === null}
          >
            {busy
              ? "Starting…"
              : drafts.length
                ? "Start a new submission"
                : "Start submission"}
          </Button>
        )}
      </aside>
    </div>
  );
}
