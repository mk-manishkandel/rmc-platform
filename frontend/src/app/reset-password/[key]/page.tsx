"use client";

import Link from "next/link";
import { use, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Alert, Button, Field } from "@/components/ui";
import { auth, type AuthError } from "@/lib/auth";

export default function ResetPasswordPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const [errors, setErrors] = useState<AuthError[]>([]);
  const [done, setDone] = useState(false);
  return (
    <AuthCard title="Choose a new password">
      {done ? (
        <Alert tone="success">
          Password changed. <Link href="/login" className="underline">Log in</Link>
        </Alert>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await auth.resetPassword(decodeURIComponent(key), String(new FormData(e.currentTarget).get("password")));
            if (r.ok || (!r.errors.length)) setDone(true);
            else setErrors(r.errors);
          }}
        >
          {errors.map((er) => <Alert key={er.message} tone="error">{er.message}</Alert>)}
          <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." />
          <Button type="submit" className="w-full">Save password</Button>
        </form>
      )}
    </AuthCard>
  );
}
