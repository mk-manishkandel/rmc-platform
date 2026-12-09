"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { api, goToLogin } from "@/lib/client";
import { cn } from "@/lib/format";
import { KINDS, ROLES, type MyPublication } from "@/lib/publications";

const FIELDS = [
  "role",
  "programme",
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

const inputCls =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm " +
  "focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

function blank(): Values {
  return {
    role: "faculty",
    programme: "",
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
                  onChange={set("role")}
                  className="sr-only"
                />
                {r.label}
              </label>
            ))}
          </div>
        </div>
        <Field
          label="Programme or department"
          hint="e.g. MBA, BBA, BIM, Faculty of Management"
          {...field("programme")}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-semibold text-slate-900">
          The publication
        </legend>
        <div>
          <label
            htmlFor="kind"
            className="block text-sm font-medium text-slate-700"
          >
            Type <span className="text-red-600">*</span>
          </label>
          <select
            id="kind"
            name="kind"
            value={v.kind}
            onChange={set("kind")}
            className={inputCls}
          >
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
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
        <div className="grid gap-4 sm:grid-cols-2">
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
        <p className="-mt-2 text-xs text-slate-500">
          Give at least one: the DOI or a link.
        </p>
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
