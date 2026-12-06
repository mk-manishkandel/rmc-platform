"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { SocialButtons } from "@/components/auth/social-buttons";
import { Alert, Button, Field } from "@/components/ui";
import { auth, errorFor, generalErrors, type AuthError } from "@/lib/auth";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next")?.match(/^\/(?!\/)/) ? params.get("next")! : "/dashboard";
  const [errors, setErrors] = useState<AuthError[]>([]);
  const [notice, setNotice] = useState(params.get("error") ? "Sign-in with that provider failed. Please try again." : "");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErrors([]);
    setNotice("");
    const r = await auth.login(String(f.get("email")), String(f.get("password")));
    setBusy(false);
    if (r.ok) {
      // Full reload on purpose: refreshes the session shown in the header.
      window.location.href = next;
    } else if (r.pending === "verify_email") {
      setNotice("Please confirm your email address first — we've sent you a link.");
    } else {
      setErrors(r.errors.length ? r.errors : [{ message: "Login failed." }]);
    }
  }

  const general = generalErrors(errors, ["email"]);
  return (
    <AuthCard
      title="Log in"
      subtitle={<>New here? <Link href="/register" className="font-medium text-brand-700 hover:underline">Create an account</Link></>}
    >
      <SocialButtons next={next} />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {notice && <Alert>{notice}</Alert>}
        {general.map((m) => <Alert key={m} tone="error">{m}</Alert>)}
        <Field label="Email" name="email" type="email" autoComplete="email" required error={errorFor(errors, "email")} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <div className="flex items-center justify-end">
          <Link href="/forgot-password" className="text-sm text-brand-700 hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Logging in…" : "Log in"}</Button>
      </form>
    </AuthCard>
  );
}
