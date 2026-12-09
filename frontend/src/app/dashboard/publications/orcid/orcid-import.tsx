"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import {
  ABOUT_KEYS,
  AboutYou,
  aboutErrors,
  type AboutValues,
} from "@/components/publications/publication-form";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { ListSkeleton, Loading, Skeleton } from "@/components/skeleton";
import { api, goToLogin } from "@/lib/client";
import { cn } from "@/lib/format";
import { KINDS } from "@/lib/publications";

type Work = {
  put_code: number;
  kind: string;
  title: string;
  venue: string;
  year: number | null;
  doi: string;
  url: string;
  added: boolean;
};
type Record_ = { orcid: string; linked: string; name: string; works: Work[] };
type Result = { created: number; skipped: { title: string; reason: string }[] };

const MAX = 50;
const kindLabel = (k: string) => KINDS.find((x) => x.value === k)?.label ?? "";
const usable = (w: Work) => !w.added && Boolean(w.doi || w.url);

const inputCls =
  "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm " +
  "focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

export function OrcidImport() {
  const [orcid, setOrcid] = useState("");
  const [record, setRecord] = useState<Record_ | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [about, setAbout] = useState<AboutValues>({
    role: "faculty",
    programme: "",
    student_id: "",
    student_email: "",
    semester: "",
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function load(id?: string) {
    setLoading(true);
    setLoadError("");
    const q = id ? `?orcid=${encodeURIComponent(id)}` : "";
    const r = await api<Record_>("GET", `/my-publications/orcid/${q}`);
    setLoading(false);
    if (r.ok) {
      setRecord(r.data.works.length || r.data.orcid ? r.data : null);
      if (r.data.orcid) setOrcid(r.data.orcid);
      else if (r.data.linked) setOrcid(r.data.linked);
      // Start with every work that can be imported ticked.
      setPicked(
        new Set(
          r.data.works
            .filter(usable)
            .slice(0, MAX)
            .map((w) => w.put_code),
        ),
      );
    } else if (r.status === 401 || r.status === 403) goToLogin();
    else
      setLoadError(
        r.status === 429
          ? "Too many lookups for now. Please try again later."
          : r.error,
      );
  }

  useEffect(() => {
    // Someone who signed in with ORCID gets their works straight away.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const toggle = (code: number) =>
    setPicked((old) => {
      const next = new Set(old);
      if (next.has(code)) next.delete(code);
      else if (next.size < MAX) next.add(code);
      return next;
    });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = aboutErrors(about);
    if (Object.keys(found).length || !confirmed || !picked.size) {
      setErrors(found);
      setError(
        !picked.size
          ? "Tick at least one publication to import."
          : Object.keys(found).length
            ? "Please fill in the highlighted fields."
            : "Please confirm that you study or work at Boston International College.",
      );
      return;
    }
    setBusy(true);
    setError("");
    const r = await api<Result>("POST", "/my-publications/orcid/", {
      orcid: record?.orcid,
      put_codes: [...picked],
      ...Object.fromEntries(ABOUT_KEYS.map((k) => [k, about[k]])),
    });
    setBusy(false);
    if (r.ok) {
      setResult(r.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (r.status === 401 || r.status === 403) goToLogin();
    else {
      setErrors(r.fields);
      setError(
        r.status === 429
          ? "Too many lookups for now. Please try again later."
          : Object.keys(r.fields).some((k) =>
                (ABOUT_KEYS as readonly string[]).includes(k),
              )
            ? "Please fill in the highlighted fields."
            : r.error,
      );
    }
  }

  if (result)
    return (
      <div className="space-y-4">
        <Alert tone={result.created ? "success" : "info"}>
          {result.created
            ? `${result.created} publication${result.created === 1 ? "" : "s"} sent for approval. You will get an email as each one is approved.`
            : "Nothing new was imported."}
        </Alert>
        {result.skipped.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <p className="font-medium text-slate-800">Not imported</p>
            <ul className="mt-2 space-y-1.5 text-slate-600">
              {result.skipped.map((s, i) => (
                <li key={i}>
                  <span className="text-slate-800">{s.title}</span> — {s.reason}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-slate-600">
              You can add these one at a time with{" "}
              <Link
                href="/dashboard/publications/new"
                className="text-brand-700 hover:underline"
              >
                Add a publication
              </Link>
              .
            </p>
          </div>
        )}
        <ButtonLink href="/dashboard/publications">
          Go to my publications
        </ButtonLink>
      </div>
    );

  return (
    <div className="space-y-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          load(orcid);
        }}
        className="space-y-2"
      >
        <label
          htmlFor="orcid"
          className="block text-sm font-medium text-slate-700"
        >
          Your ORCID iD
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="orcid"
            value={orcid}
            onChange={(e) => setOrcid(e.target.value)}
            placeholder="0000-0002-1825-0097"
            className={cn(inputCls, "min-w-0 flex-1 font-mono")}
          />
          <Button type="submit" variant="secondary" disabled={loading}>
            {loading ? "Loading…" : "Load my works"}
          </Button>
        </div>
        {loadError ? (
          <p className="text-xs text-red-600">{loadError}</p>
        ) : (
          <p className="text-xs text-slate-500">
            Only works that are public on your ORCID record can be loaded.{" "}
            <a
              href="https://orcid.org/register"
              target="_blank"
              rel="noreferrer"
              className="text-brand-700 hover:underline"
            >
              No ORCID yet?
            </a>
          </p>
        )}
      </form>

      {loading && (
        <Loading label="Loading your ORCID works">
          <Skeleton className="mb-3 h-5 w-64" />
          <ListSkeleton rows={4} />
        </Loading>
      )}

      {record && !loading && (
        <form onSubmit={submit} className="space-y-8" noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <section className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-semibold text-slate-900">
                Works on {record.name || record.orcid} ({record.works.length})
              </h2>
              {record.works.some(usable) && (
                <button
                  type="button"
                  className="text-sm text-brand-700 hover:underline"
                  onClick={() =>
                    setPicked(
                      picked.size
                        ? new Set()
                        : new Set(
                            record.works
                              .filter(usable)
                              .slice(0, MAX)
                              .map((w) => w.put_code),
                          ),
                    )
                  }
                >
                  {picked.size ? "Untick all" : "Tick all"}
                </button>
              )}
            </div>
            {record.works.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
                There are no public works on this ORCID record.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                {record.works.map((w) => {
                  const ok = usable(w);
                  return (
                    <li key={w.put_code}>
                      <label
                        className={cn(
                          "flex gap-3 p-4",
                          ok
                            ? "cursor-pointer hover:bg-slate-50"
                            : "opacity-60",
                        )}
                      >
                        <input
                          type="checkbox"
                          disabled={!ok}
                          checked={picked.has(w.put_code)}
                          onChange={() => toggle(w.put_code)}
                          className="mt-1 size-4 shrink-0 accent-brand-700"
                        />
                        <span className="min-w-0 text-sm">
                          <span className="block font-medium text-slate-900">
                            {w.title || "(untitled)"}
                          </span>
                          <span className="mt-0.5 block text-slate-600">
                            {[kindLabel(w.kind), w.venue, w.year]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          {w.doi ? (
                            <a
                              href={`https://doi.org/${w.doi}`}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"
                            >
                              {w.doi}
                              <ExternalLink className="size-3" aria-hidden />
                            </a>
                          ) : null}
                          {w.added ? (
                            <span className="mt-1 block text-xs text-emerald-700">
                              Already in your publications
                            </span>
                          ) : !ok ? (
                            <span className="mt-1 block text-xs text-amber-700">
                              No DOI or link on ORCID: add it by hand instead
                            </span>
                          ) : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {picked.size >= MAX && (
              <p className="text-xs text-slate-500">
                At most {MAX} at a time: import the rest afterwards.
              </p>
            )}
          </section>

          {record.works.some(usable) && (
            <>
              <AboutYou
                v={about}
                setV={setAbout}
                err={(k) => errors[k]?.[0]}
                field={(k) => ({
                  name: k,
                  value: about[k],
                  onChange: (e) =>
                    setAbout((old) => ({ ...old, [k]: e.target.value })),
                  error: errors[k]?.[0],
                })}
              />
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 size-4 accent-brand-700"
                />
                <span>
                  I am a student, alumnus or member of staff of Boston
                  International College, and I am one of the authors of the
                  publications I have ticked.
                </span>
              </label>
              <div className="border-t border-slate-200 pt-6">
                <Button type="submit" disabled={busy || !picked.size}>
                  {busy
                    ? "Importing… this can take a minute"
                    : `Send ${picked.size} for approval`}
                </Button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}
