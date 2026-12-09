import type { Metadata } from "next";
import Link from "next/link";
import { PublicationForm } from "@/components/publications/publication-form";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: "Add a publication" };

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
        / Add
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-slate-900">
        Add a publication
      </h1>
      <p className="mt-1 mb-8 text-slate-600">
        For students, alumni, faculty and staff of Boston International College:
        a paper, chapter or book that has already been published. The Research
        Management Cell checks it before it is listed on the website.
      </p>
      <p className="-mt-4 mb-8 text-sm text-slate-600">
        Have several on ORCID?{" "}
        <Link
          href="/dashboard/publications/orcid"
          className="font-medium text-brand-700 hover:underline"
        >
          Import them from ORCID
        </Link>{" "}
        instead.
      </p>
      <PublicationForm />
    </Container>
  );
}
