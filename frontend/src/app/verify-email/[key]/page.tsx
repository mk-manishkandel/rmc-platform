"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Alert } from "@/components/ui";
import { auth } from "@/lib/auth";

export default function VerifyEmailPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const [state, setState] = useState<"working" | "ok" | "error">("working");

  useEffect(() => {
    auth.verifyEmail(decodeURIComponent(key)).then((r) => {
      if (r.ok) {
        setState("ok");
        // Full reload on purpose: refreshes the session shown in the header.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        setTimeout(() => (window.location.href = "/dashboard"), 1500);
      } else setState(r.errors.length ? "error" : "ok");
    });
  }, [key]);

  return (
    <AuthCard title="Confirm your email">
      {state === "working" && <p className="text-slate-600">Confirming…</p>}
      {state === "ok" && <Alert tone="success">Your email address is confirmed. Taking you to your dashboard…</Alert>}
      {state === "error" && (
        <Alert tone="error">
          This link is invalid or has expired. <Link href="/login" className="underline">Log in</Link> to get a new one.
        </Alert>
      )}
    </AuthCard>
  );
}
