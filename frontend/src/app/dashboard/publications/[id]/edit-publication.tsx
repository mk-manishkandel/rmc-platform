"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PublicationForm } from "@/components/publications/publication-form";
import { Alert, Container } from "@/components/ui";
import { FormSkeleton, Loading, Skeleton } from "@/components/skeleton";
import { api, goToLogin } from "@/lib/client";
import { cn } from "@/lib/format";
import { PUB_TONE, type MyPublication } from "@/lib/publications";

export function EditPublication({ id }: { id: string }) {
  const [pub, setPub] = useState<MyPublication | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<MyPublication>("GET", `/my-publications/${id}/`).then((r) => {
      if (r.ok) setPub(r.data);
      else if (r.status === 401 || r.status === 403) goToLogin();
      else
        setError(
          r.status === 404 ? "This publication was not found." : r.error,
        );
    });
  }, [id]);

  return (
    <Container className="max-w-3xl py-10">
      <nav className="text-sm text-slate-500">
        <Link href="/dashboard" className="hover:text-brand-700">
          Dashboard
        </Link>{" "}
        /{" "}
        <Link href="/dashboard/publications" className="hover:text-brand-700">
          My publications
        </Link>{" "}
        / Edit
      </nav>
      {error && (
        <div className="mt-6">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      {!pub && !error && (
        <Loading>
          <Skeleton className="mt-3 h-9 w-2/3" />
          <div className="mt-8">
            <FormSkeleton />
          </div>
        </Loading>
      )}
      {pub && (
        <>
          <div className="mt-2 mb-8 flex flex-wrap items-start justify-between gap-3">
            <h1 className="font-serif text-3xl font-semibold text-slate-900">
              Edit publication
            </h1>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-medium",
                PUB_TONE[pub.status],
              )}
            >
              {pub.status_label}
            </span>
          </div>
          {pub.admin_note && (
            <div className="mb-6">
              <Alert tone={pub.status === "rejected" ? "error" : "info"}>
                <span className="font-medium">Note from the RMC:</span>{" "}
                {pub.admin_note}
              </Alert>
            </div>
          )}
          <PublicationForm initial={pub} />
        </>
      )}
    </Container>
  );
}
