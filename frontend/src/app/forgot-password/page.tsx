"use client";

import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Alert, Button, Field } from "@/components/ui";
import { auth } from "@/lib/auth";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  return (
    <AuthCard title="Reset your password" subtitle="Enter your email and we'll send you a reset link.">
      {sent ? (
        <Alert tone="success">If an account exists for that address, a reset link is on its way.</Alert>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            await auth.requestPasswordReset(String(new FormData(e.currentTarget).get("email")));
            setSent(true);
          }}
        >
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Button type="submit" className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthCard>
  );
}
