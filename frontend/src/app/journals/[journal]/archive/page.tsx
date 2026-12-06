import type { Metadata } from "next";
import { EditionCard } from "@/components/journal-bits";
import { Container } from "@/components/ui";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ journal: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const j = await api.journal((await params).journal);
  return { title: `Archive — ${j.short_name}` };
}

export default async function ArchivePage({ params }: Props) {
  const { journal } = await params;
  const [editions, detail] = await Promise.all([
    api.editions(journal),
    api.journal(journal),
  ]);
  const byYear = new Map<number | string, typeof editions>();
  for (const e of editions) {
    const year = e.volume?.year ?? e.published_at?.slice(0, 4) ?? "Other";
    byYear.set(year, [...(byYear.get(year) ?? []), e]);
  }
  return (
    <Container className="py-10">
      <h2 className="font-serif text-2xl font-semibold text-slate-900">
        Archive
      </h2>
      {editions.length === 0 && (
        <p className="mt-4 text-slate-600">No issues yet.</p>
      )}
      <div className="mt-6 space-y-8">
        {[...byYear.entries()].map(([year, eds]) => (
          <section key={year}>
            <h3 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">
              {year}
              {eds[0]?.volume && ` · Volume ${eds[0].volume.number}`}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {eds.map((e) => (
                <EditionCard
                  key={e.slug}
                  journal={journal}
                  edition={e}
                  icon={detail.icon}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Container>
  );
}
