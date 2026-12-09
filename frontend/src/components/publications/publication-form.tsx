"use client";

import { useRouter } from "next/navigation";
import {
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import { Alert, Button, Field } from "@/components/ui";
import { api, goToLogin } from "@/lib/client";
import { cn } from "@/lib/format";
import { KINDS, ROLES, type MyPublication } from "@/lib/publications";
import { Select } from "@/components/select";
import { Wand2 } from "lucide-react";

const FIELDS = [
  "role",
  "programme",
  "student_id",
  "student_email",
  "semester",
  "kind",
  "title",
  "authors",
  "venue",
  "year",
  "volume",
  "issue",
  "pages",
  "doi",
  "url",
  "indexed_in",
  "keywords",
  "abstract",
] as const;
type Key = (typeof FIELDS)[number];
type Values = Record<Key, string>;

// BIC programmes and how many terms each has: MBA runs in trimesters, the rest in semesters.
const PROGRAMMES: Record<string, number> = {
  BBA: 8,
  "BBA-Finance": 8,
  "BBA-BI": 8,
  BCSIT: 8,
  BHM: 8,
  BCIS: 8,
  MBA: 6,
};
const termLabel = (programme: string) =>
  programme === "MBA" ? "Trimester" : "Semester";
const ordinal = (n: number) => n + ({ 1: "st", 2: "nd", 3: "rd" }[n] ?? "th");

/** Students and alumni give their BIC student details, so the RMC can check them. */
const isStudent = (role: string) => role === "student" || role === "alumni";

/** Checks done before sending, so the person sees every missing field at once. */
function localErrors(v: Values): Record<string, string[]> {
  const e = aboutErrors(v);
  if (!v.doi.trim() && !v.url.trim())
    e.doi = ["Give the DOI or a link to the published paper."];
  return e;
}

/** The checks on "About you", also used by the ORCID import. */
export function aboutErrors(v: AboutValues): Record<string, string[]> {
  const e: Record<string, string[]> = {};
  if (isStudent(v.role)) {
    for (const k of [
      "student_id",
      "student_email",
      "programme",
      "semester",
    ] as const)
      if (!v[k].trim()) e[k] = ["Required for students and alumni."];
    if (v.programme && !(v.programme in PROGRAMMES))
      e.programme = ["Choose a BIC programme."];
    if (v.student_email && !/^\S+@\S+\.\S+$/.test(v.student_email))
      e.student_email = ["Enter a valid email address."];
  }
  return e;
}

const inputCls =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm " +
  "focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

function blank(): Values {
  return {
    role: "faculty",
    programme: "",
    student_id: "",
    student_email: "",
    semester: "",
    kind: "journal_article",
    title: "",
    authors: "",
    venue: "",
    year: String(new Date().getFullYear()),
    volume: "",
    issue: "",
    pages: "",
    doi: "",
    url: "",
    indexed_in: "",
    keywords: "",
    abstract: "",
  };
}

export function PublicationForm({ initial }: { initial?: MyPublication }) {
  const router = useRouter();
  const [v, setV] = useState<Values>(() =>
    initial
      ? (Object.fromEntries(
          FIELDS.map((k) => [k, String(initial[k] ?? "")]),
        ) as Values)
      : blank(),
  );
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(Boolean(initial));

  const set = (k: Key) => (e: { target: { value: string } }) =>
    setV((old) => ({ ...old, [k]: e.target.value }));
  const err = (k: Key) => errors[k]?.[0];
  const field = (k: Key) => ({
    name: k,
    value: v[k],
    onChange: set(k),
    error: err(k),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = localErrors(v);
    if (Object.keys(found).length || !confirmed) {
      setErrors(found);
      setError(
        !confirmed && !Object.keys(found).length
          ? "Please confirm that you study or work at Boston International College."
          : "Please fill in the highlighted fields.",
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setBusy(true);
    setError("");
    const body = { ...v, year: Number(v.year) || v.year };
    const r = initial
      ? await api<MyPublication>(
          "PATCH",
          `/my-publications/${initial.id}/`,
          body,
        )
      : await api<MyPublication>("POST", "/my-publications/", body);
    setBusy(false);
    if (r.ok) {
      router.push(`/dashboard/publications?saved=${r.data.id}`);
      router.refresh();
      return;
    }
    if (r.status === 401 || r.status === 403) return goToLogin();
    setErrors(r.fields);
    setError(
      r.fields.non_field_errors?.[0] ?? "Please check the highlighted fields.",
    );
  }

  async function remove() {
    if (
      !initial ||
      !confirm("Delete this publication from your list and the website?")
    )
      return;
    const r = await api("DELETE", `/my-publications/${initial.id}/`);
    if (r.ok) {
      router.push("/dashboard/publications");
      router.refresh();
    } else setError(r.error);
  }

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      {initial?.status === "approved" && (
        <Alert>
          This publication is on the website. If you change it, it is hidden
          again until the Research Management Cell approves the changes.
        </Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}

      <AboutYou v={v} setV={setV} err={(k) => err(k)} field={(k) => field(k)} />

      <fieldset className="space-y-4">
        <legend className="font-semibold text-slate-900">
          The publication
        </legend>
        <DoiFill
          onFound={(found) =>
            setV((old) => ({
              ...old,
              // Only what Crossref knows; anything it leaves blank stays as typed.
              ...Object.fromEntries(
                Object.entries(found)
                  .filter(([k, x]) => k in old && x !== "" && x != null)
                  .map(([k, x]) => [k, String(x)]),
              ),
            }))
          }
        />
        <Select
          id="kind"
          label="Type"
          required
          value={v.kind}
          onChange={(x) => setV((old) => ({ ...old, kind: x }))}
          options={KINDS}
        />
        <Field label="Title" required {...field("title")} />
        <Field
          label="Authors"
          required
          hint="Everyone, in the order printed, separated by commas"
          {...field("authors")}
        />
        <Field
          label="Published in"
          required
          hint="Journal, conference proceedings or publisher"
          {...field("venue")}
        />
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Year" required inputMode="numeric" {...field("year")} />
          <Field label="Volume" {...field("volume")} />
          <Field label="Issue" {...field("issue")} />
          <Field label="Pages" hint="e.g. 12-25" {...field("pages")} />
        </div>
        <div
          className={cn(
            "rounded-xl border p-4",
            err("doi") ? "border-red-300 bg-red-50/40" : "border-slate-200",
          )}
        >
          <p className="text-sm font-medium text-slate-700">
            DOI or link to the paper <span className="text-red-600">*</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            One of the two is required, so readers and the RMC can find the
            published paper.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field
              label="DOI"
              hint="e.g. 10.3126/bicjom.v2i1.84323"
              {...field("doi")}
            />
            <Field
              label="Link to the paper"
              type="url"
              hint="If there is no DOI"
              {...field("url")}
            />
          </div>
        </div>
        <Field
          label="Indexed in"
          hint="e.g. Scopus, Web of Science, NepJOL, DOAJ"
          {...field("indexed_in")}
        />
        <Field
          label="Keywords"
          hint="Separated by commas"
          {...field("keywords")}
        />
        <div>
          <label
            htmlFor="abstract"
            className="block text-sm font-medium text-slate-700"
          >
            Abstract
          </label>
          <textarea
            id="abstract"
            name="abstract"
            rows={6}
            value={v.abstract}
            onChange={set("abstract")}
            className={inputCls}
          />
          {err("abstract") && (
            <p className="mt-1 text-xs text-red-600">{err("abstract")}</p>
          )}
        </div>
      </fieldset>

      {!initial && (
        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 size-4 accent-brand-700"
          />
          <span>
            I am a student, alumnus or member of staff of Boston International
            College, and I am one of the authors of this publication.
          </span>
        </label>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save changes" : "Send for approval"}
        </Button>
        {initial && (
          <button
            type="button"
            onClick={remove}
            className="text-sm font-medium text-red-700 hover:underline"
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}

type Found = Partial<Record<Key, string | number | null>>;

/** Paste a DOI and the publication's details come from Crossref. */
function DoiFill({ onFound }: { onFound: (found: Found) => void }) {
  const [doi, setDoi] = useState("");
  const [state, setState] = useState<"" | "busy" | "done">("");
  const [error, setError] = useState("");

  async function fill() {
    if (!doi.trim()) return setError("Paste the DOI first.");
    setState("busy");
    setError("");
    const r = await api<Found>(
      "GET",
      `/my-publications/lookup/?doi=${encodeURIComponent(doi.trim())}`,
    );
    if (r.ok) {
      onFound(r.data);
      setState("done");
    } else {
      if (r.status === 401 || r.status === 403) return goToLogin();
      setState("");
      setError(
        r.status === 429
          ? "Too many lookups for now. Please fill in the form by hand or try later."
          : r.error,
      );
    }
  }

  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
      <label
        htmlFor="doi-fill"
        className="flex items-center gap-2 text-sm font-medium text-slate-800"
      >
        <Wand2 className="size-4 text-brand-700" aria-hidden />
        Have a DOI? Fill in the form from it
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id="doi-fill"
          value={doi}
          onChange={(e) => {
            setDoi(e.target.value);
            setState("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              fill();
            }
          }}
          placeholder="e.g. 10.3126/bicjom.v2i1.84323 or https://doi.org/…"
          className={cn(inputCls, "mt-0 min-w-0 flex-1")}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={fill}
          disabled={state === "busy"}
        >
          {state === "busy" ? "Looking up…" : "Fill in"}
        </Button>
      </div>
      {error ? (
        <p className="mt-2 text-xs text-red-600">{error}</p>
      ) : state === "done" ? (
        <p className="mt-2 text-xs text-emerald-700">
          Filled in from Crossref. Please check the details below and add
          anything missing.
        </p>
      ) : (
        <p className="mt-2 text-xs text-slate-500">
          The title, authors, journal, year, volume, issue and pages are filled
          in for you.
        </p>
      )}
    </div>
  );
}

export type AboutValues = Record<(typeof ABOUT_KEYS)[number], string>;
export const ABOUT_KEYS = [
  "role",
  "programme",
  "student_id",
  "student_email",
  "semester",
] as const;

/** Who is adding the publication: shared by the form and the ORCID import. */
export function AboutYou<T extends AboutValues>({
  v,
  setV,
  err,
  field,
}: {
  v: T;
  setV: Dispatch<SetStateAction<T>>;
  err: (k: keyof AboutValues) => string | undefined;
  field: (k: keyof AboutValues) => {
    name: string;
    value: string;
    onChange: (e: { target: { value: string } }) => void;
    error?: string;
  };
}) {
  return (
    <fieldset className="space-y-4">
      <legend className="font-semibold text-slate-900">About you</legend>
      <div>
        <span className="block text-sm font-medium text-slate-700">
          You are adding this as <span className="text-red-600">*</span>
        </span>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup">
          {ROLES.map((r) => (
            <label
              key={r.value}
              className={cn(
                "cursor-pointer rounded-md px-4 py-2 text-sm ring-1 ring-inset",
                v.role === r.value
                  ? "bg-brand-700 text-white ring-brand-700"
                  : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50",
              )}
            >
              <input
                type="radio"
                name="role"
                value={r.value}
                checked={v.role === r.value}
                onChange={(e) => {
                  const role = e.target.value;
                  setV((old) => ({
                    ...old,
                    role,
                    // A department is not a programme, and vice versa.
                    ...(isStudent(role) !== isStudent(old.role) && {
                      programme: "",
                      semester: "",
                    }),
                  }));
                }}
                className="sr-only"
              />
              {r.label}
            </label>
          ))}
        </div>
      </div>
      {isStudent(v.role) ? (
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
          <p className="text-sm text-slate-600 sm:col-span-2">
            {v.role === "alumni"
              ? "Your details as a BIC student, so the RMC can check them."
              : "Your BIC student details, so the RMC can check them."}{" "}
            They are not shown on the website.
          </p>
          <Field label="Student ID" required {...field("student_id")} />
          <Field
            label="Student email"
            type="email"
            required
            hint="The email the college gave you"
            {...field("student_email")}
          />
          <Select
            id="programme"
            label="Programme"
            required
            value={v.programme in PROGRAMMES ? v.programme : ""}
            onChange={(x) =>
              setV((old) => ({
                ...old,
                programme: x,
                // Keep the term only if the new programme has it.
                semester:
                  Number(old.semester) <= (PROGRAMMES[x] ?? 0)
                    ? old.semester
                    : "",
              }))
            }
            options={Object.keys(PROGRAMMES).map((p) => ({
              value: p,
              label: p,
            }))}
            error={err("programme")}
          />
          <Select
            id="semester"
            label={termLabel(v.programme)}
            required
            value={v.semester}
            onChange={(x) => setV((old) => ({ ...old, semester: x }))}
            placeholder={v.programme ? "Choose…" : "Choose the programme first"}
            options={Array.from(
              { length: PROGRAMMES[v.programme] ?? 0 },
              (_, i) => ({
                value: String(i + 1),
                label: `${ordinal(i + 1)} ${termLabel(v.programme).toLowerCase()}`,
              }),
            )}
            error={err("semester")}
            hint={
              v.role === "alumni"
                ? `Your ${termLabel(v.programme).toLowerCase()} when you did this research`
                : undefined
            }
          />
        </div>
      ) : (
        <Field
          label="Department"
          hint="e.g. Faculty of Management, Research Management Cell"
          {...field("programme")}
        />
      )}
    </fieldset>
  );
}
