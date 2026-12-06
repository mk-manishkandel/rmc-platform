"use client";

import { Button, Container } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Container className="py-24 text-center">
      <h1 className="font-serif text-3xl font-semibold text-slate-900">Something went wrong</h1>
      <p className="mt-3 text-slate-600">The service may be temporarily unavailable. Please try again.</p>
      <Button onClick={reset} className="mt-6">Try again</Button>
    </Container>
  );
}
