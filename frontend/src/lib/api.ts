import "server-only";
import { notFound } from "next/navigation";
import type {
  ArticleDetail,
  ArticleSummary,
  EditionSummary,
  Journal,
  JournalDetail,
  Paginated,
} from "./types";
import {
  type Conference,
  type ConferenceSummary,
  tidyConference,
} from "./conferences";
import type { PublicationPage } from "./publications";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

export class ApiError extends Error {}

async function get<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}/api/v1${path}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("The journal service is temporarily unavailable.");
  }
  if (res.status === 404) notFound();
  if (!res.ok) throw new ApiError(`API error ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

export const api = {
  journals: () => get<Journal[]>("/journals/"),
  journal: (j: string) =>
    get<JournalDetail>(`/journals/${encodeURIComponent(j)}/`),
  editions: (j: string) =>
    get<EditionSummary[]>(`/journals/${encodeURIComponent(j)}/editions/`),
  edition: (j: string, e: string) =>
    get<EditionSummary>(
      `/journals/${encodeURIComponent(j)}/editions/${encodeURIComponent(e)}/`,
    ),
  editionArticles: (j: string, e: string) =>
    get<ArticleSummary[]>(
      `/journals/${encodeURIComponent(j)}/articles/?edition=${encodeURIComponent(e)}`,
    ),
  articles: (j: string, params: { q?: string; page?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.page && params.page > 1) qs.set("page", String(params.page));
    return get<Paginated<ArticleSummary>>(
      `/journals/${encodeURIComponent(j)}/articles/?${qs}`,
    );
  },
  conferences: () => get<ConferenceSummary[]>("/conferences/"),
  conference: async (slug: string) =>
    tidyConference(
      await get<Conference>(`/conferences/${encodeURIComponent(slug)}/`),
    ),
  publications: (params: Record<string, string>) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
    return get<PublicationPage>(`/publications/?${qs}`);
  },
  article: (j: string, a: string) =>
    get<ArticleDetail>(
      `/journals/${encodeURIComponent(j)}/articles/${encodeURIComponent(a)}/`,
    ),
};
