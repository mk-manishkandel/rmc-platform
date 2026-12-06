import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { ProfileGate } from "@/components/profile-gate";
import { StartSubmission, type JournalChoice } from "./start-submission";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Start a submission" };

export default async function SubmitStartPage({
  searchParams,
}: {
  searchParams: Promise<{ journal?: string; call?: string }>;
}) {
  const { journal, call } = await searchParams;
  const journals = await api.journals();
  const details = await Promise.all(journals.map((j) => api.journal(j.slug)));
  const choices: JournalChoice[] = details.map((j) => ({
    slug: j.slug,
    name: j.name,
    rolling: j.accepts_rolling_submissions,
    calls: j.open_calls
      .filter((c) => c.is_accepting_submissions)
      .map((c) => ({
        slug: c.slug,
        title: c.title,
        theme: c.theme,
        closes: c.cfp_closes_at,
      })),
  }));

  return (
    <>
      <PageHeader title="Start a submission">
        Choose where you are sending your paper. You can save your work and come
        back to it at any time before you submit.
      </PageHeader>
      <Container className="py-10">
        <ProfileGate>
          <StartSubmission
            journals={choices}
            initialJournal={journal}
            initialCall={call}
          />
        </ProfileGate>
      </Container>
    </>
  );
}
