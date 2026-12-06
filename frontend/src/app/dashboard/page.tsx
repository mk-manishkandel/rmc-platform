"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FilePlus2, ClipboardCheck, UserRound } from "lucide-react";
import { Alert, Container } from "@/components/ui";

type Me = {
  given_name: string;
  full_name: string;
  email: string;
  affiliation: string;
  orcid_id: string | null;
  roles: { role: string; venue: string; edition: string | null }[];
};

export default function DashboardPage() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    fetch("/api/v1/me/", { credentials: "same-origin" }).then(async (r) => {
      if (r.status === 403 || r.status === 401) {
        // Full reload on purpose: refreshes the session shown in the header.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/login?next=/dashboard";
        return;
      }
      setMe(r.ok ? await r.json() : null);
    });
  }, []);

  if (me === undefined) return <Container className="py-16 text-slate-500">Loading…</Container>;
  if (me === null) return <Container className="py-16"><Alert tone="error">Could not load your profile.</Alert></Container>;

  return (
    <Container className="py-10">
      <h1 className="font-serif text-3xl font-semibold text-slate-900">Welcome, {me.given_name}</h1>
      <p className="mt-1 text-slate-600">{me.email}{me.affiliation && ` · ${me.affiliation}`}</p>

      <div className="mt-8">
        <Alert>
          The submission and peer-review workspace is being built. Soon you will submit papers,
          track their status and review manuscripts from here.
        </Alert>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { icon: FilePlus2, title: "My submissions", text: "Submit and track your papers.", soon: true },
          { icon: ClipboardCheck, title: "Reviews", text: "Review invitations and assignments.", soon: true },
          { icon: UserRound, title: "Profile", text: me.orcid_id ? `ORCID ${me.orcid_id}` : "Add your ORCID iD and expertise.", soon: true },
        ].map(({ icon: Icon, title, text, soon }) => (
          <div key={title} className="rounded-xl border border-slate-200 p-5">
            <Icon className="size-6 text-brand-700" aria-hidden />
            <h2 className="mt-3 font-semibold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
            {soon && <p className="mt-3 text-xs font-medium text-slate-400">Coming soon</p>}
          </div>
        ))}
      </div>

      {me.roles.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold text-slate-900">Your roles</h2>
          <ul className="mt-2 text-sm text-slate-700">
            {me.roles.map((r) => (
              <li key={`${r.role}-${r.venue}-${r.edition}`}>
                {r.role.replace(/_/g, " ")} — {r.venue}{r.edition && ` (${r.edition})`}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm">
            <Link href="/admin/" className="text-brand-700 hover:underline">Open the administration panel</Link>
          </p>
        </section>
      )}
    </Container>
  );
}
