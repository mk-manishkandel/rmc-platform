import type { Metadata } from "next";
import { JournalCard } from "@/components/journal-bits";
import { Container, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Journals" };

export default async function JournalsPage() {
  const journals = await api.journals();
  return (
    <>
      <PageHeader title="Journals">
        Peer-reviewed, open-access journals published by the Research Management Cell.
      </PageHeader>
      <Container className="grid gap-6 py-10 lg:grid-cols-2">
        {journals.map((j) => (
          <JournalCard key={j.slug} journal={j} />
        ))}
      </Container>
    </>
  );
}
