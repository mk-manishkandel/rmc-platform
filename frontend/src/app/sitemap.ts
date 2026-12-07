import type { MetadataRoute } from "next";
import { api } from "@/lib/api";
import { CONFERENCES } from "@/lib/conferences";

export const dynamic = "force-dynamic";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://rmc.bic.edu.np";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE}/` },
    { url: `${SITE}/journals` },
    { url: `${SITE}/about` },
    { url: `${SITE}/conferences` },
    ...CONFERENCES.map((c) => ({ url: `${SITE}/conferences/${c.slug}` })),
  ];
  try {
    for (const j of await api.journals()) {
      entries.push({ url: `${SITE}/journals/${j.slug}` }, { url: `${SITE}/journals/${j.slug}/archive` });
      for (const e of await api.editions(j.slug)) {
        entries.push({ url: `${SITE}/journals/${j.slug}/issues/${e.slug}` });
        for (const a of await api.editionArticles(j.slug, e.slug)) {
          entries.push({ url: `${SITE}/journals/${j.slug}/articles/${a.slug}`, lastModified: a.published_at ?? undefined });
        }
      }
    }
  } catch {
    // API unavailable: return the static entries.
  }
  return entries;
}
