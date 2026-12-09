import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui";
import { OrcidImport } from "./orcid-import";

export const metadata: Metadata = { title: "Import from ORCID" };

export default function Page() {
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
        / Import from ORCID
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-slate-900">
        Import from ORCID
      </h1>
      <p className="mt-1 mb-8 text-slate-600">
        Load the works on your ORCID record, tick the ones to add, and they are
        sent to the Research Management Cell for approval together. Details are
        completed from Crossref where the work has a DOI.
      </p>
      <OrcidImport />
    </Container>
  );
}
