"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Download,
  Eye,
  FileText,
  MessageSquare,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Alert, Button, Container, Field } from "@/components/ui";
import { CountrySelect } from "@/components/country-select";
import { StatusBadge, NEXT_STEP } from "@/components/submissions/status";
import { api, formatBytes, goToLogin } from "@/lib/client";
import { cn, formatDate } from "@/lib/format";
import type {
  ArticleTypeOption,
  JournalDetail,
  Problem,
  Submission,
  SubmissionAuthor,
  SubmissionFile,
} from "@/lib/types";

/** The in-browser viewer for a file (opens in a new tab). */
function viewUrl(f: SubmissionFile): string {
  return f.download_url
    .replace("/api/v1/submissions/", "/view/submissions/")
    .replace(/\/download$/, "");
}

const STEPS = [
  {
    key: "details",
    label: "Details",
    fields: ["edition", "article_type", "title", "abstract", "keywords"],
  },
  { key: "authors", label: "Authors", fields: ["authors"] },
  { key: "files", label: "Files", fields: ["files"] },
  {
    key: "statements",
    label: "Statements",
    fields: [
      "conflict_of_interest",
      "declared_original",
      "declared_authors_agree",
      "license",
    ],
  },
  { key: "review", label: "Review & submit", fields: [] },
] as const;
type StepKey = (typeof STEPS)[number]["key"];

const FILE_HELP: Record<
  string,
  { label: string; hint: string; accept: string }
> = {
  anonymized_manuscript: {
    label: "Anonymized manuscript",
    hint: "The full paper with author names, affiliations and acknowledgements removed. Word or PDF.",
    accept: ".doc,.docx,.pdf,.odt",
  },
  title_page: {
    label: "Title page",
    hint: "Title, all authors with affiliations and emails, and acknowledgements. Word or PDF.",
    accept: ".doc,.docx,.pdf,.odt",
  },
  manuscript: {
    label: "Manuscript",
    hint: "The full paper. Word or PDF.",
    accept: ".doc,.docx,.pdf,.odt",
  },
  response_to_reviewers: {
    label: "Response to reviewers",
    hint: "How you addressed each comment. Word or PDF.",
    accept: ".doc,.docx,.pdf,.odt",
  },
  supplementary: {
    label: "Supplementary files",
    hint: "Optional: data, figures or appendices.",
    accept: ".doc,.docx,.pdf,.odt,.xlsx,.xls,.csv,.zip,.png,.jpg,.jpeg,.txt",
  },
};

const input =
  "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

export function SubmissionWorkspace({ id }: { id: number }) {
  const [sub, setSub] = useState<Submission | null>(null);
  const [journal, setJournal] = useState<JournalDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await api<Submission>("GET", `/submissions/${id}/`);
    if (!r.ok) {
      if (r.status === 401 || r.status === 403) return goToLogin();
      setError(r.status === 404 ? "This submission was not found." : r.error);
      return;
    }
    setSub(r.data);
    const j = await api<JournalDetail>(
      "GET",
      `/journals/${r.data.journal.slug}/`,
    );
    if (j.ok) setJournal(j.data);
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  if (error)
    return (
      <Container className="py-10">
        <Alert tone="error">{error}</Alert>
      </Container>
    );
  if (!sub)
    return (
      <Container className="py-10 text-sm text-slate-500">Loading…</Container>
    );

  const mode = sub.is_author_editable
    ? sub.status === "revision_requested"
      ? "revision"
      : "edit"
    : "view";

  return (
    <>
      <div className="border-b border-slate-200 bg-slate-50">
        <Container className="py-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" aria-hidden /> My submissions
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">
              {sub.title || "Untitled submission"}
            </h1>
            <StatusBadge status={sub.status} label={sub.status_label} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {[
              sub.reference_code,
              sub.journal.name,
              sub.call?.title ?? "General submission",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </Container>
      </div>
      <Container className="py-8">
        {mode === "edit" && (
          <Wizard
            sub={sub}
            setSub={setSub}
            types={journal?.article_types ?? []}
            reload={load}
          />
        )}
        {mode === "revision" && (
          <Revision sub={sub} setSub={setSub} reload={load} />
        )}
        {mode === "view" && <Overview sub={sub} setSub={setSub} />}
      </Container>
    </>
  );
}

/* ------------------------------------------------------------------ wizard */

function Wizard({
  sub,
  setSub,
  types,
  reload,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
  types: ArticleTypeOption[];
  reload: () => Promise<void>;
}) {
  const [step, setStep] = useState<StepKey>("details");
  const [problems, setProblems] = useState<Problem[]>([]);
  const idx = STEPS.findIndex((s) => s.key === step);

  useEffect(() => {
    api<{ ready: boolean; problems: Problem[] }>(
      "GET",
      `/submissions/${sub.id}/check/`,
    ).then((r) => r.ok && setProblems(r.data.problems));
  }, [sub]);

  const stepProblems = (key: StepKey) =>
    problems.filter((p) =>
      (STEPS.find((s) => s.key === key)?.fields as readonly string[]).includes(
        p.field,
      ),
    );
  const go = (key: StepKey) => {
    setStep(key);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => go(STEPS[Math.min(idx + 1, STEPS.length - 1)].key);

  return (
    <div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav aria-label="Submission steps">
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1">
          {STEPS.map((s, i) => {
            const issues = s.key === "review" ? [] : stepProblems(s.key);
            const done = s.key !== "review" && issues.length === 0;
            return (
              <li key={s.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => go(s.key)}
                  aria-current={step === s.key ? "step" : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm",
                    step === s.key
                      ? "bg-brand-50 font-medium text-brand-800"
                      : "text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      done
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 text-slate-700",
                    )}
                  >
                    {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                  </span>
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
        {sub.status === "draft" && <DeleteDraft id={sub.id} />}
      </nav>

      <div className="min-w-0">
        {sub.status === "returned_to_author" && <EditorMessage sub={sub} />}
        {step === "details" && (
          <DetailsStep
            sub={sub}
            setSub={setSub}
            types={types}
            problems={stepProblems("details")}
            onNext={next}
          />
        )}
        {step === "authors" && (
          <AuthorsStep
            sub={sub}
            reload={reload}
            problems={stepProblems("authors")}
            onNext={next}
          />
        )}
        {step === "files" && (
          <FilesStep
            sub={sub}
            reload={reload}
            problems={stepProblems("files")}
            onNext={next}
          />
        )}
        {step === "statements" && (
          <StatementsStep
            sub={sub}
            setSub={setSub}
            problems={stepProblems("statements")}
            onNext={next}
          />
        )}
        {step === "review" && (
          <ReviewStep sub={sub} setSub={setSub} problems={problems} go={go} />
        )}
      </div>
    </div>
  );
}

function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {intro && <p className="mt-1 text-sm text-slate-600">{intro}</p>}
      <div className="mt-6 space-y-5">{children}</div>
    </section>
  );
}

function Problems({ items }: { items: Problem[] }) {
  if (!items.length) return null;
  return (
    <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
      <p className="font-medium">Still needed</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {items.map((p, i) => (
          <li key={i}>
            {p.message}
            {p.field === "profile" && (
              <>
                {" "}
                <Link href="/account" className="font-medium underline">
                  Open your profile
                </Link>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SaveBar({
  saving,
  saved,
  error,
  onSave,
  label = "Save and continue",
}: {
  saving: boolean;
  saved?: boolean;
  error?: string;
  onSave: () => void;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
      <Button onClick={onSave} disabled={saving}>
        {saving ? "Saving…" : label}
      </Button>
      {saved && <span className="text-sm text-emerald-700">Saved</span>}
      {error && <span className="text-sm text-red-700">{error}</span>}
    </div>
  );
}

function useSaver<T>(path: string, method: "PATCH" | "PUT") {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  async function save(body: unknown): Promise<T | null> {
    setSaving(true);
    setError("");
    setFields({});
    const r = await api<T>(method, path, body);
    setSaving(false);
    if (r.ok) return r.data;
    if (r.status === 401 || r.status === 403) goToLogin();
    setError(r.error);
    setFields(r.fields);
    return null;
  }
  return { save, saving, error, fields };
}

function DetailsStep({
  sub,
  setSub,
  types,
  problems,
  onNext,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
  types: ArticleTypeOption[];
  problems: Problem[];
  onNext: () => void;
}) {
  const [form, setForm] = useState({
    title: sub.title,
    article_type: sub.article_type,
    abstract: sub.abstract,
    keywords: sub.keywords.join(", "),
    references: sub.references,
  });
  const { save, saving, error, fields } = useSaver<Submission>(
    `/submissions/${sub.id}/`,
    "PATCH",
  );
  const words = form.abstract.trim()
    ? form.abstract.trim().split(/\s+/).length
    : 0;
  const titleWords = form.title.trim()
    ? form.title.trim().split(/\s+/).length
    : 0;
  const kw = form.keywords
    .split(/[,;]/)
    .map((k) => k.trim())
    .filter(Boolean);

  async function submit() {
    const data = await save({ ...form, keywords: kw });
    if (data) {
      setSub(data);
      onNext();
    }
  }

  return (
    <Section title="About your paper">
      <Problems items={problems.filter((p) => p.field === "edition")} />
      <div>
        <label
          htmlFor="article_type"
          className="block text-sm font-medium text-slate-700"
        >
          Article type <span className="text-red-600">*</span>
        </label>
        <select
          id="article_type"
          className={input}
          value={form.article_type ?? ""}
          onChange={(e) =>
            setForm({
              ...form,
              article_type: e.target.value ? Number(e.target.value) : null,
            })
          }
        >
          <option value="">Choose…</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
              {t.word_limit
                ? ` (up to ${t.word_limit.toLocaleString()} words)`
                : ""}
            </option>
          ))}
        </select>
      </div>
      <Field
        label="Title"
        name="title"
        required
        value={form.title}
        hint={`${titleWords} of at most 12 words`}
        error={
          titleWords > 12
            ? `Shorten the title to 12 words (now ${titleWords}).`
            : fields.title?.[0]
        }
        onChange={(e) => setForm({ ...form, title: e.target.value })}
      />
      <div>
        <label
          htmlFor="abstract"
          className="block text-sm font-medium text-slate-700"
        >
          Abstract <span className="text-red-600">*</span>
        </label>
        <textarea
          id="abstract"
          rows={9}
          className={input}
          value={form.abstract}
          onChange={(e) => setForm({ ...form, abstract: e.target.value })}
        />
        <p
          className={cn(
            "mt-1 text-xs",
            words && (words < 150 || words > 250)
              ? "text-amber-700"
              : "text-slate-500",
          )}
        >
          {words} words · 150–250 required
        </p>
      </div>
      <Field
        label="Keywords"
        name="keywords"
        required
        hint={`Separate with commas. 4–6 keywords (${kw.length} entered).`}
        value={form.keywords}
        error={fields.keywords?.[0]}
        onChange={(e) => setForm({ ...form, keywords: e.target.value })}
      />
      <div>
        <label
          htmlFor="references"
          className="block text-sm font-medium text-slate-700"
        >
          References{" "}
          <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <textarea
          id="references"
          rows={5}
          className={input}
          placeholder="Paste your reference list, one per line (APA 7)."
          value={form.references}
          onChange={(e) => setForm({ ...form, references: e.target.value })}
        />
      </div>
      <SaveBar saving={saving} error={error} onSave={submit} />
    </Section>
  );
}

const EMPTY_AUTHOR: SubmissionAuthor = {
  given_name: "",
  family_name: "",
  email: "",
  affiliation: "",
  country: "NP",
  orcid_id: "",
  is_corresponding: false,
};

function AuthorsStep({
  sub,
  reload,
  problems,
  onNext,
}: {
  sub: Submission;
  reload: () => Promise<void>;
  problems: Problem[];
  onNext: () => void;
}) {
  const [authors, setAuthors] = useState<SubmissionAuthor[]>(
    sub.authors.length
      ? sub.authors
      : [{ ...EMPTY_AUTHOR, is_corresponding: true }],
  );
  const { save, saving, error } = useSaver<SubmissionAuthor[]>(
    `/submissions/${sub.id}/authors/`,
    "PUT",
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>[]>(
    [],
  );
  const update = (i: number, patch: Partial<SubmissionAuthor>) => {
    setAuthors((list) =>
      list.map((a, j) =>
        j === i
          ? { ...a, ...patch }
          : patch.is_corresponding
            ? { ...a, is_corresponding: false }
            : a,
      ),
    );
    // Clear the message of a field once the author edits it.
    setFieldErrors((errs) =>
      errs.map((e, j) =>
        j === i
          ? Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch)))
          : e,
      ),
    );
  };
  const move = (i: number, d: number) =>
    setAuthors((list) => {
      const next = [...list];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  async function submit() {
    const errs = authors.map((a) => {
      const e: Record<string, string[]> = {};
      if (!a.given_name.trim()) e.given_name = ["Enter the given name."];
      if (!a.family_name.trim()) e.family_name = ["Enter the family name."];
      if (!/^\S+@\S+\.\S+$/.test(a.email.trim()))
        e.email = ["Enter a valid email address."];
      if (!a.affiliation.trim()) e.affiliation = ["Enter the affiliation."];
      if (!a.country) e.country = ["Choose a country."];
      return e;
    });
    setFieldErrors(errs);
    if (errs.some((e) => Object.keys(e).length)) return;
    const data = await save(authors.map((a) => ({ ...a, id: undefined })));
    if (data) {
      await reload();
      onNext();
    }
  }

  return (
    <Section
      title="Authors"
      intro="List every author in the order they should appear. Exactly one is the corresponding author, who receives all messages."
    >
      <Problems items={problems} />
      {authors.map((a, i) => (
        <fieldset key={i} className="rounded-xl border border-slate-200 p-5">
          <legend className="px-1 text-sm font-medium text-slate-900">
            Author {i + 1}
          </legend>
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Given name"
              required
              value={a.given_name}
              id={`given-${i}`}
              error={fieldErrors[i]?.given_name?.[0]}
              onChange={(e) => update(i, { given_name: e.target.value })}
            />
            <Field
              label="Family name"
              required
              value={a.family_name}
              id={`family-${i}`}
              error={fieldErrors[i]?.family_name?.[0]}
              onChange={(e) => update(i, { family_name: e.target.value })}
            />
            <Field
              label="Email"
              type="email"
              required
              value={a.email}
              id={`email-${i}`}
              error={fieldErrors[i]?.email?.[0]}
              onChange={(e) => update(i, { email: e.target.value })}
            />
            <Field
              label="Affiliation"
              required
              value={a.affiliation}
              id={`aff-${i}`}
              error={fieldErrors[i]?.affiliation?.[0]}
              hint="Department, institution, city"
              onChange={(e) => update(i, { affiliation: e.target.value })}
            />
            <CountrySelect
              label="Country"
              required
              value={a.country}
              id={`country-${i}`}
              error={fieldErrors[i]?.country?.[0]}
              onChange={(country) => update(i, { country })}
            />
            <Field
              label="ORCID iD"
              value={a.orcid_id}
              id={`orcid-${i}`}
              placeholder="0000-0000-0000-0000"
              onChange={(e) => update(i, { orcid_id: e.target.value })}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="corresponding"
                className="accent-brand-700"
                checked={a.is_corresponding}
                onChange={() => update(i, { is_corresponding: true })}
              />
              Corresponding author
            </label>
            <span className="ml-auto flex gap-2">
              {i > 0 && (
                <button
                  type="button"
                  className="text-slate-600 hover:text-slate-900"
                  onClick={() => move(i, -1)}
                >
                  Move up
                </button>
              )}
              {i < authors.length - 1 && (
                <button
                  type="button"
                  className="text-slate-600 hover:text-slate-900"
                  onClick={() => move(i, 1)}
                >
                  Move down
                </button>
              )}
              {authors.length > 1 && (
                <button
                  type="button"
                  className="text-red-700 hover:text-red-800"
                  onClick={() => setAuthors((l) => l.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              )}
            </span>
          </div>
        </fieldset>
      ))}
      <Button
        variant="secondary"
        onClick={() => setAuthors((l) => [...l, { ...EMPTY_AUTHOR }])}
      >
        <Plus className="size-4" aria-hidden /> Add author
      </Button>
      <SaveBar saving={saving} error={error} onSave={submit} />
    </Section>
  );
}

function FileSlot({
  sub,
  kind,
  required,
  files,
  reload,
}: {
  sub: Submission;
  kind: string;
  required: boolean;
  files: SubmissionFile[];
  reload: () => Promise<void>;
}) {
  const help = FILE_HELP[kind];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const multiple = kind === "supplementary";

  async function upload(file: File) {
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", file);
    const r = await api<SubmissionFile>(
      "POST",
      `/submissions/${sub.id}/files/`,
      fd,
    );
    if (!r.ok) setError(r.error);
    await reload();
    setBusy(false);
  }
  async function remove(f: SubmissionFile) {
    setBusy(true);
    const r = await api("DELETE", `/submissions/${sub.id}/files/${f.id}/`);
    if (!r.ok) setError(r.error);
    await reload();
    setBusy(false);
  }

  return (
    <div className="rounded-xl border border-slate-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium text-slate-900">
            {help.label} {required && <span className="text-red-600">*</span>}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">{help.hint}</p>
        </div>
        {
          <label
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50",
              busy && "pointer-events-none opacity-60",
            )}
          >
            <Upload className="size-4" aria-hidden />
            {busy
              ? "Uploading…"
              : files.length && !multiple
                ? "Replace"
                : "Upload"}
            <input
              type="file"
              className="sr-only"
              accept={help.accept}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) upload(f);
              }}
            />
          </label>
        }
      </div>
      {files.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-md bg-slate-50">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-3 px-3 py-2 text-sm"
            >
              <FileText
                className="size-4 shrink-0 text-slate-400"
                aria-hidden
              />
              <a
                href={viewUrl(f)}
                target="_blank"
                rel="noopener"
                className="min-w-0 truncate text-brand-700 hover:underline"
                title="View in the browser"
              >
                {f.original_name}
              </a>
              <span className="shrink-0 text-slate-500">
                {formatBytes(f.size_bytes)}
              </span>
              <a
                href={f.download_url}
                className="shrink-0 text-slate-400 hover:text-brand-700"
                aria-label={`Download ${f.original_name}`}
              >
                <Download className="size-4" aria-hidden />
              </a>
              <button
                type="button"
                onClick={() => remove(f)}
                disabled={busy}
                className="ml-auto text-slate-400 hover:text-red-700"
                aria-label={`Remove ${f.original_name}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

function FilesStep({
  sub,
  reload,
  problems,
  onNext,
}: {
  sub: Submission;
  reload: () => Promise<void>;
  problems: Problem[];
  onNext: () => void;
}) {
  const round = sub.upload_round;
  const kinds = [...sub.required_files, "supplementary"];
  return (
    <Section
      title="Files"
      intro={
        sub.review_mode === "double_blind"
          ? "This journal uses double-blind review: reviewers must not be able to tell who wrote the paper. Upload the paper without names, and put the author details on a separate title page."
          : "Upload your manuscript."
      }
    >
      <Problems items={problems} />
      {kinds.map((k) => (
        <FileSlot
          key={k}
          sub={sub}
          kind={k}
          required={sub.required_files.includes(k)}
          files={sub.files.filter((f) => f.kind === k && f.round === round)}
          reload={reload}
        />
      ))}
      <p className="text-xs text-slate-500">Each file can be up to 25 MB.</p>
      <SaveBar saving={false} onSave={onNext} label="Continue" />
    </Section>
  );
}

function StatementsStep({
  sub,
  setSub,
  problems,
  onNext,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
  problems: Problem[];
  onNext: () => void;
}) {
  const [form, setForm] = useState({
    cover_letter: sub.cover_letter,
    conflict_of_interest: sub.conflict_of_interest,
    funding_statement: sub.funding_statement,
    ethics_statement: sub.ethics_statement,
    data_availability: sub.data_availability,
    declared_original: sub.declared_original,
    declared_authors_agree: sub.declared_authors_agree,
    license_agreed: !!sub.license_agreed_at,
  });
  const { save, saving, error } = useSaver<Submission>(
    `/submissions/${sub.id}/`,
    "PATCH",
  );
  const text = (
    key: keyof typeof form,
    label: string,
    hint: string,
    required = false,
    rows = 3,
  ) => (
    <div>
      <label htmlFor={key} className="block text-sm font-medium text-slate-700">
        {label}{" "}
        {required ? (
          <span className="text-red-600">*</span>
        ) : (
          <span className="font-normal text-slate-500">(optional)</span>
        )}
      </label>
      <textarea
        id={key}
        rows={rows}
        className={input}
        placeholder={hint}
        value={form[key] as string}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </div>
  );
  const box = (
    key: "declared_original" | "declared_authors_agree" | "license_agreed",
    label: ReactNode,
  ) => (
    <label className="flex gap-3 text-sm text-slate-700">
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-brand-700"
        checked={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
      />
      <span>{label}</span>
    </label>
  );

  async function submit() {
    const data = await save(form);
    if (data) {
      setSub(data);
      onNext();
    }
  }

  return (
    <Section title="Statements and declarations">
      <Problems items={problems} />
      {text(
        "cover_letter",
        "Note to the editor",
        "Anything the editors should know about this paper.",
        false,
        4,
      )}
      {text(
        "conflict_of_interest",
        "Conflict of interest",
        "For example: The authors declare no conflict of interest.",
        true,
      )}
      {text(
        "funding_statement",
        "Funding",
        "Grants or sponsors that supported this work.",
      )}
      {text(
        "ethics_statement",
        "Ethics",
        "Ethics approval or consent, if your study involved people or animals.",
      )}
      {text(
        "data_availability",
        "Data availability",
        "Where readers can find the data behind your results.",
      )}
      <div className="space-y-3 rounded-xl border border-slate-200 p-5">
        {box(
          "declared_original",
          "This paper is original, free of plagiarism and written in English, follows APA 7th edition, and has not been published or submitted elsewhere.",
        )}
        {box(
          "declared_authors_agree",
          "All authors have read and approved this submission.",
        )}
        {box(
          "license_agreed",
          <>
            If accepted, the paper will be published open access under the
            Creative Commons Attribution (CC BY) licence.
          </>,
        )}
      </div>
      <SaveBar saving={saving} error={error} onSave={submit} />
    </Section>
  );
}

function ReviewStep({
  sub,
  setSub,
  problems,
  go,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
  problems: Problem[];
  go: (k: StepKey) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const stepOf = (field: string) =>
    STEPS.find((s) => (s.fields as readonly string[]).includes(field));

  async function submit() {
    setBusy(true);
    setError("");
    const r = await api<Submission>("POST", `/submissions/${sub.id}/submit/`);
    setBusy(false);
    if (r.ok) {
      setSub(r.data);
      window.scrollTo({ top: 0 });
      return;
    }
    setError(r.error || "Please fix the items listed above.");
  }

  const row = (label: string, value: ReactNode) => (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-900">
        {value || <span className="text-slate-400">—</span>}
      </dd>
    </div>
  );

  return (
    <Section
      title="Review and submit"
      intro="Check everything below. You cannot edit the paper after you submit unless the editors return it to you."
    >
      {problems.length > 0 ? (
        <div className="rounded-md bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <p className="flex items-center gap-2 font-medium">
            <CircleAlert className="size-4" aria-hidden /> Before you can submit
          </p>
          <ul className="mt-2 space-y-1">
            {problems.map((p, i) => {
              const s = stepOf(p.field);
              return (
                <li key={i} className="flex flex-wrap gap-x-2">
                  <span>{p.message}</span>
                  {s && (
                    <button
                      type="button"
                      className="font-medium underline"
                      onClick={() => go(s.key)}
                    >
                      Go to {s.label}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <Alert tone="success">Everything is in place. You can submit.</Alert>
      )}
      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-5">
        {row("Journal", sub.journal.name)}
        {row("Call", sub.call?.title ?? "General submission")}
        {row("Article type", sub.article_type_name)}
        {row("Title", sub.title)}
        {row("Keywords", sub.keywords.join(", "))}
        {row(
          "Authors",
          sub.authors
            .map(
              (a) =>
                `${a.given_name} ${a.family_name}${a.is_corresponding ? " (corresponding)" : ""}`,
            )
            .join(", "),
        )}
        {row(
          "Files",
          sub.files
            .filter((f) => f.round === sub.upload_round)
            .map((f) => `${f.kind_label}: ${f.original_name}`)
            .join("; "),
        )}
      </dl>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="border-t border-slate-200 pt-5">
        <Button onClick={submit} disabled={busy || problems.length > 0}>
          {busy
            ? "Submitting…"
            : sub.status === "returned_to_author"
              ? "Resubmit"
              : "Submit paper"}
        </Button>
      </div>
    </Section>
  );
}

function DeleteDraft({ id }: { id: number }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="mt-6 hidden border-t border-slate-200 pt-4 lg:block">
      {confirm ? (
        <div className="space-y-2 text-sm">
          <p className="text-slate-700">Delete this draft and its files?</p>
          <div className="flex gap-3">
            <button
              type="button"
              className="font-medium text-red-700"
              onClick={async () => {
                const r = await api("DELETE", `/submissions/${id}/`);
                if (r.ok) router.push("/dashboard");
              }}
            >
              Delete
            </button>
            <button
              type="button"
              className="text-slate-600"
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="flex items-center gap-2 text-sm text-slate-500 hover:text-red-700"
        >
          <Trash2 className="size-4" aria-hidden /> Delete draft
        </button>
      )}
    </div>
  );
}

function EditorMessage({ sub }: { sub: Submission }) {
  // Events come newest first; show the editors' latest message, not the author's own.
  const last = sub.events.find((e) => e.message && !e.from_author);
  if (!last) return null;
  return (
    <div className="mb-8 rounded-xl border border-orange-200 bg-orange-50 p-5 text-sm text-orange-900">
      <p className="font-medium">
        Message from the editors · {formatDate(last.created_at)}
      </p>
      <p className="mt-2 whitespace-pre-line">{last.message}</p>
    </div>
  );
}

/* ---------------------------------------------------------------- revision */

function Revision({
  sub,
  setSub,
  reload,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
  reload: () => Promise<void>;
}) {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const round = sub.upload_round;
  const main =
    sub.review_mode === "double_blind" ? "anonymized_manuscript" : "manuscript";

  useEffect(() => {
    api<{ problems: Problem[] }>("GET", `/submissions/${sub.id}/check/`).then(
      (r) => r.ok && setProblems(r.data.problems),
    );
  }, [sub]);

  async function submit() {
    setBusy(true);
    setError("");
    const r = await api<Submission>("POST", `/submissions/${sub.id}/submit/`);
    setBusy(false);
    if (r.ok) setSub(r.data);
    else setError(r.error);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <EditorMessage sub={sub} />
        <Section
          title={`Upload revision ${round}`}
          intro="Upload the revised manuscript and a response that explains how you addressed each reviewer comment."
        >
          <FileSlot
            sub={sub}
            kind={main}
            required
            files={sub.files.filter(
              (f) => f.kind === main && f.round === round,
            )}
            reload={reload}
          />
          <FileSlot
            sub={sub}
            kind="response_to_reviewers"
            required
            files={sub.files.filter(
              (f) => f.kind === "response_to_reviewers" && f.round === round,
            )}
            reload={reload}
          />
          <FileSlot
            sub={sub}
            kind="supplementary"
            required={false}
            files={sub.files.filter(
              (f) => f.kind === "supplementary" && f.round === round,
            )}
            reload={reload}
          />
          <Problems items={problems} />
          {error && <Alert tone="error">{error}</Alert>}
          <div className="border-t border-slate-200 pt-5">
            <Button onClick={submit} disabled={busy || problems.length > 0}>
              {busy ? "Submitting…" : "Submit revision"}
            </Button>
          </div>
        </Section>
      </div>
      <Sidebar sub={sub} />
    </div>
  );
}

/* -------------------------------------------------------------------- view */

function Overview({
  sub,
  setSub,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
}) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-8">
        {sub.status === "submitted" && (
          <Alert tone="success">
            Your paper was submitted
            {sub.reference_code ? ` as ${sub.reference_code}` : ""}. We have
            emailed you a confirmation. The editors will check it shortly and
            you will be notified of every decision here and by email.
          </Alert>
        )}
        {NEXT_STEP[sub.status] && <Alert>{NEXT_STEP[sub.status]}</Alert>}
        <section>
          <h2 className="text-lg font-semibold text-slate-900">Abstract</h2>
          <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-700">
            {sub.abstract}
          </p>
          {sub.keywords.length > 0 && (
            <p className="mt-3 text-sm text-slate-600">
              <span className="font-medium">Keywords:</span>{" "}
              {sub.keywords.join(", ")}
            </p>
          )}
        </section>
        <section>
          <h2 className="text-lg font-semibold text-slate-900">Files</h2>
          <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {sub.files.map((f) => (
              <li
                key={f.id}
                className="flex items-center gap-3 px-4 py-3 text-sm"
              >
                <FileText
                  className="size-4 shrink-0 text-slate-400"
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block truncate text-slate-900">
                    {f.original_name}
                  </span>
                  <span className="text-xs text-slate-500">
                    {f.kind_label} · round {f.round} ·{" "}
                    {formatBytes(f.size_bytes)}
                  </span>
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-3">
                  <a
                    href={viewUrl(f)}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
                  >
                    <Eye className="size-3.5" aria-hidden /> View
                  </a>
                  <a
                    href={f.download_url}
                    className="text-slate-500 hover:text-brand-700"
                    aria-label={`Download ${f.original_name}`}
                  >
                    <Download className="size-4" aria-hidden />
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </section>
        {sub.can_message && <RequestChange sub={sub} setSub={setSub} />}
        {sub.can_withdraw && <Withdraw sub={sub} setSub={setSub} />}
      </div>
      <Sidebar sub={sub} />
    </div>
  );
}

function Sidebar({ sub }: { sub: Submission }) {
  return (
    <aside className="space-y-6">
      <div className="rounded-xl border border-slate-200 p-5 text-sm">
        <dl className="space-y-2">
          {[
            ["Reference", sub.reference_code],
            ["Article type", sub.article_type_name],
            ["Submitted", sub.submitted_at && formatDate(sub.submitted_at)],
            ["Revised", sub.revised_at && formatDate(sub.revised_at)],
            ["Accepted", sub.accepted_at && formatDate(sub.accepted_at)],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium text-slate-900">{v}</dd>
              </div>
            ))}
        </dl>
        <p className="mt-4 border-t border-slate-100 pt-3 text-slate-600">
          {sub.authors
            .map((a) => `${a.given_name} ${a.family_name}`)
            .join(", ")}
        </p>
      </div>
      <div>
        <h2 className="text-sm font-semibold text-slate-900">History</h2>
        <ol className="mt-3 space-y-4 border-l border-slate-200 pl-4">
          {[...sub.events].reverse().map((e, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-brand-600 ring-4 ring-white" />
              <p className="font-medium text-slate-900">
                {e.event === "author_message"
                  ? "You wrote to the editors"
                  : e.to_status_label || e.event}
              </p>
              <p className="text-xs text-slate-500">
                {formatDate(e.created_at)}
              </p>
              {e.message && (
                <p className="mt-1 whitespace-pre-line text-slate-600">
                  {e.message}
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}

function RequestChange({
  sub,
  setSub,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open)
    return (
      <section className="rounded-xl border border-slate-200 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <MessageSquare className="size-4 text-slate-400" aria-hidden />
          Need to change something?
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          A submitted paper is locked. If you spotted a mistake, such as a wrong
          file or a missing co-author, ask the editors. They can return the
          paper to you so you can fix it.
        </p>
        {sent && (
          <p className="mt-3 text-sm text-emerald-700">
            Your message was sent to the editors. Their reply will come by email
            and appear here.
          </p>
        )}
        <Button
          variant="secondary"
          className="mt-4"
          onClick={() => {
            setOpen(true);
            setSent(false);
          }}
        >
          Request a change
        </Button>
      </section>
    );

  return (
    <section className="rounded-xl border border-brand-200 bg-brand-50/40 p-5">
      <h2 className="font-semibold text-slate-900">Request a change</h2>
      <p className="mt-1 text-sm text-slate-600">
        Tell the editors what needs changing and why. They will be emailed and
        will reply to you.
      </p>
      <textarea
        rows={4}
        maxLength={2000}
        className={input}
        placeholder="For example: I uploaded an older version of the manuscript. Please return the submission so I can replace it."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        aria-label="Message to the editors"
      />
      <p className="mt-1 text-right text-xs text-slate-500">
        {message.length} / 2000
      </p>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex gap-3">
        <Button
          disabled={busy || message.trim().length < 10}
          onClick={async () => {
            setBusy(true);
            const r = await api<Submission>(
              "POST",
              `/submissions/${sub.id}/messages/`,
              { message },
            );
            setBusy(false);
            if (!r.ok) return setError(r.error);
            setSub(r.data);
            setMessage("");
            setError("");
            setOpen(false);
            setSent(true);
          }}
        >
          {busy ? "Sending…" : "Send to the editors"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </section>
  );
}

function Withdraw({
  sub,
  setSub,
}: {
  sub: Submission;
  setSub: (s: Submission) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-slate-500 hover:text-red-700"
      >
        Withdraw this submission
      </button>
    );
  return (
    <div className="rounded-xl border border-red-200 p-5">
      <p className="font-medium text-slate-900">Withdraw submission</p>
      <p className="mt-1 text-sm text-slate-600">
        The editors will be told. This cannot be undone.
      </p>
      <textarea
        rows={3}
        className={input}
        placeholder="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex gap-3">
        <Button
          className="bg-red-700 hover:bg-red-800"
          onClick={async () => {
            const r = await api<Submission>(
              "POST",
              `/submissions/${sub.id}/withdraw/`,
              { reason },
            );
            if (r.ok) setSub(r.data);
            else setError(r.error);
          }}
        >
          Withdraw
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
