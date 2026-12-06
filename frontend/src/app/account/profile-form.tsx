"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Button, Container, Field, PageHeader } from "@/components/ui";
import { CountrySelect } from "@/components/country-select";
import { api, goToLogin } from "@/lib/client";
import type { Me } from "@/lib/types";

type Form = Pick<
  Me,
  | "title"
  | "given_name"
  | "family_name"
  | "affiliation"
  | "department"
  | "country"
  | "phone"
>;

const EMPTY: Form = {
  title: "",
  given_name: "",
  family_name: "",
  affiliation: "",
  department: "",
  country: "NP",
  phone: "",
};

/** Only same-site paths, so the link cannot send people to another website. */
function safeNext(next: string | null): string {
  return next && /^\/(?!\/)/.test(next) ? next : "/dashboard";
}

export function ProfileForm() {
  const params = useSearchParams();
  const setup = params.get("setup") === "1";
  const next = safeNext(params.get("next"));
  const [me, setMe] = useState<Me | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Me>("GET", "/me/").then((r) => {
      if (!r.ok) {
        if (r.status === 401 || r.status === 403) goToLogin();
        else setError(r.error);
        return;
      }
      setMe(r.data);
      setForm({
        title: r.data.title,
        given_name: r.data.given_name,
        family_name: r.data.family_name,
        affiliation: r.data.affiliation,
        department: r.data.department,
        country: r.data.country || "NP",
        phone: r.data.phone,
      });
    });
  }, []);

  const set = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setSaved(false);
    setErrors((e) => {
      const copy = { ...e };
      for (const k of Object.keys(patch)) delete copy[k];
      return copy;
    });
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const missing: Record<string, string[]> = {};
    if (!form.given_name.trim())
      missing.given_name = ["Enter your given name."];
    if (!form.affiliation.trim())
      missing.affiliation = ["Enter your institution."];
    if (!form.country) missing.country = ["Choose your country."];
    if (!form.phone.trim()) missing.phone = ["Enter your phone number."];
    if (Object.keys(missing).length) return setErrors(missing);

    setBusy(true);
    const r = await api<Me>("PATCH", "/me/", form);
    setBusy(false);
    if (!r.ok) {
      setErrors(r.fields);
      if (!Object.keys(r.fields).length) setError(r.error);
      return;
    }
    setMe(r.data);
    setForm((f) => ({ ...f, phone: r.data.phone, country: r.data.country }));
    setError("");
    if (setup) {
      // Full reload: the header and dashboard pick up the finished profile.
      window.location.href = next;
    } else setSaved(true);
  }

  if (!me) {
    return (
      <Container className="py-16 text-slate-500">
        {error || "Loading…"}
      </Container>
    );
  }

  const err = (k: string) => errors[k]?.[0];
  return (
    <>
      <PageHeader title={setup ? "Set up your profile" : "Your profile"}>
        {setup
          ? "Welcome! Before you continue, tell us a little about yourself. Editors use these details to contact you about your submissions."
          : "Editors use these details to contact you about your submissions. Fields marked * are required."}
      </PageHeader>
      <Container className="py-10">
        <form onSubmit={onSubmit} noValidate className="max-w-3xl space-y-6">
          {error && <Alert tone="error">{error}</Alert>}
          {saved && <Alert tone="success">Your profile was saved.</Alert>}

          <fieldset className="space-y-4 rounded-xl border border-slate-200 p-5">
            <legend className="px-1 text-sm font-semibold text-slate-900">
              Name
            </legend>
            <div className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]">
              <Field
                label="Title"
                name="title"
                placeholder="Dr., Prof."
                value={form.title}
                onChange={(e) => set({ title: e.target.value })}
                error={err("title")}
              />
              <Field
                label="Given name"
                name="given_name"
                autoComplete="given-name"
                required
                value={form.given_name}
                onChange={(e) => set({ given_name: e.target.value })}
                error={err("given_name")}
              />
              <Field
                label="Family name"
                name="family_name"
                autoComplete="family-name"
                value={form.family_name}
                onChange={(e) => set({ family_name: e.target.value })}
                error={err("family_name")}
              />
            </div>
          </fieldset>

          <fieldset className="space-y-4 rounded-xl border border-slate-200 p-5">
            <legend className="px-1 text-sm font-semibold text-slate-900">
              Contact
            </legend>
            <div>
              <p className="block text-sm font-medium text-slate-700">Email</p>
              <p className="mt-1 text-sm text-slate-900">{me.email}</p>
            </div>
            <Field
              label="Phone number"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              placeholder="98XXXXXXXX"
              hint="Nepali numbers without +977; others with their country code, e.g. +44 …"
              value={form.phone}
              onChange={(e) => set({ phone: e.target.value })}
              error={err("phone")}
            />
          </fieldset>

          <fieldset className="space-y-4 rounded-xl border border-slate-200 p-5">
            <legend className="px-1 text-sm font-semibold text-slate-900">
              Institution
            </legend>
            <Field
              label="Institution / affiliation"
              name="affiliation"
              autoComplete="organization"
              required
              value={form.affiliation}
              onChange={(e) => set({ affiliation: e.target.value })}
              error={err("affiliation")}
            />
            <Field
              label="Department"
              name="department"
              value={form.department}
              onChange={(e) => set({ department: e.target.value })}
              error={err("department")}
            />
            <CountrySelect
              id="country"
              label="Country"
              required
              value={form.country}
              onChange={(code) => set({ country: code })}
              error={err("country")}
            />
          </fieldset>

          {me.orcid_id && (
            <p className="text-sm text-slate-600">
              ORCID iD:{" "}
              <a
                href={`https://orcid.org/${me.orcid_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-700 hover:underline"
              >
                {me.orcid_id}
              </a>
            </p>
          )}

          <div className="flex items-center gap-4">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : setup ? "Save and continue" : "Save changes"}
            </Button>
            {!setup && (
              <Link
                href="/dashboard"
                className="text-sm text-slate-600 hover:underline"
              >
                Back to dashboard
              </Link>
            )}
          </div>
        </form>
      </Container>
    </>
  );
}
