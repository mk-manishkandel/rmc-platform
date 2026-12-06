import type { Metadata } from "next";
import { CheckCircle2, Mail } from "lucide-react";
import { Alert, Container } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Submit a paper" };

export default async function SubmitPage({ params }: { params: Promise<{ journal: string }> }) {
  const journal = await api.journal((await params).journal);
  return (
    <Container className="max-w-3xl py-10">
      <h2 className="font-serif text-2xl font-semibold text-slate-900">Submit a paper</h2>
      <p className="mt-3 text-slate-700">
        {journal.name} invites original, research-based articles in management and related
        multidisciplinary fields from researchers and scholars.
      </p>
      <div className="mt-6">
        <Alert>
          Online submission with tracking and peer review is being launched on this platform. Until
          it opens, please submit your manuscript by email to the Research Department.
        </Alert>
      </div>
      <section className="mt-8">
        <h3 className="font-semibold text-slate-900">Before you submit</h3>
        <ul className="mt-3 space-y-2 text-slate-700">
          {[
            "The article is original and not submitted or published anywhere else.",
            "It follows the journal's prescribed format (APA referencing).",
            "All authors have agreed to the submission and the author list.",
            "An abstract and 4–6 keywords are included.",
          ].map((t) => (
            <li key={t} className="flex gap-2">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-8 rounded-xl border border-slate-200 p-5">
        <h3 className="flex items-center gap-2 font-semibold text-slate-900">
          <Mail className="size-5 text-brand-700" aria-hidden /> Contact
        </h3>
        <p className="mt-2 text-sm text-slate-700">
          Research Department, Boston International College
          <br />
          Bharatpur-10, Hakim Chowk, Chitwan · Tel: 056-598892, 056-598992
          {journal.contact_email && (
            <>
              <br />
              <a href={`mailto:${journal.contact_email}`} className="text-brand-700 hover:underline">
                {journal.contact_email}
              </a>
            </>
          )}
        </p>
      </section>
    </Container>
  );
}
