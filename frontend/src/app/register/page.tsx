"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { CountrySelect } from "@/components/country-select";
import { PhoneInput } from "@/components/phone-input";
import { SocialButtons } from "@/components/auth/social-buttons";
import { Alert, Button, Field } from "@/components/ui";
import { auth, errorFor, generalErrors, type AuthError } from "@/lib/auth";

export default function RegisterPage() {
  const [errors, setErrors] = useState<AuthError[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [country, setCountry] = useState("NP");
  const [phone, setPhone] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErrors([]);
    const r = await auth.signup({
      email: f.get("email"),
      password: f.get("password"),
      given_name: f.get("given_name"),
      family_name: f.get("family_name"),
      affiliation: f.get("affiliation"),
      country,
      phone,
      accept_terms: f.get("accept_terms") === "on",
    });
    setBusy(false);
    // Full reload on purpose: refreshes the session shown in the header.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (r.ok) window.location.href = "/dashboard";
    else if (r.pending === "verify_email") setDone(String(f.get("email")));
    else setErrors(r.errors);
  }

  if (done) {
    return (
      <AuthCard title="Check your email">
        <Alert tone="success">
          We sent a confirmation link to <strong>{done}</strong>. Open it to
          activate your account.
        </Alert>
      </AuthCard>
    );
  }

  const known = [
    "email",
    "password",
    "given_name",
    "family_name",
    "affiliation",
    "country",
    "phone",
    "accept_terms",
  ];
  return (
    <AuthCard
      wide
      title="Create your account"
      subtitle={
        <>
          Already registered?{" "}
          <Link
            href="/login"
            className="font-medium text-brand-700 hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <SocialButtons inline />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {generalErrors(errors, known).map((m) => (
          <Alert key={m} tone="error">
            {m}
          </Alert>
        ))}
        <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <Field
            label="Given name"
            name="given_name"
            autoComplete="given-name"
            required
            error={errorFor(errors, "given_name")}
          />
          <Field
            label="Family name"
            name="family_name"
            autoComplete="family-name"
            error={errorFor(errors, "family_name")}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            error={errorFor(errors, "email")}
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            hint="At least 10 characters."
            error={errorFor(errors, "password")}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <PhoneInput
            id="phone"
            label="Phone number"
            required
            value={phone}
            defaultCountry="NP"
            onChange={setPhone}
            error={errorFor(errors, "phone")}
          />
          <CountrySelect
            id="country"
            label="Country"
            value={country}
            onChange={setCountry}
            required
            error={errorFor(errors, "country")}
          />
        </div>
        <Field
          label="Institution / affiliation"
          name="affiliation"
          autoComplete="organization"
          required
          error={errorFor(errors, "affiliation")}
        />
        <div>
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="accept_terms"
              className="mt-1"
              required
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="text-brand-700 hover:underline">
                Terms of Use
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-brand-700 hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errorFor(errors, "accept_terms") && (
            <p className="mt-1 text-xs text-red-600">
              {errorFor(errors, "accept_terms")}
            </p>
          )}
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthCard>
  );
}
