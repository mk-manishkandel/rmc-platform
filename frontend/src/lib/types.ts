export type Volume = { number: number; year: number; title: string };

export type EditionSummary = {
  slug: string;
  title: string;
  kind: "regular" | "special" | "conference";
  number: number | null;
  volume: Volume | null;
  theme: string;
  cover_image: string | null;
  status: string;
  published_at: string | null;
  cfp_opens_at: string | null;
  cfp_closes_at: string | null;
  review_mode: string;
  nepjol_issue_url: string;
  article_count: number;
  is_accepting_submissions: boolean;
  description?: string;
};

export type Journal = {
  slug: string;
  name: string;
  short_name: string;
  kind: string;
  tagline: string;
  issn_print: string;
  issn_online: string;
  brand_color: string;
  logo: string | null;
  publishing_host: "nepjol" | "self";
  nepjol_url: string;
  article_count: number;
  latest_edition: EditionSummary | null;
};

export type JournalDetail = Journal & {
  description: string;
  aims_and_scope: string;
  publisher: string;
  contact_email: string;
  default_license: string;
  accepts_rolling_submissions: boolean;
  board: { name: string; position: string; affiliation: string }[];
  open_calls: EditionSummary[];
};

export type Author = {
  full_name: string;
  given_name: string;
  family_name: string;
  affiliation: string;
  orcid_id: string;
  is_corresponding: boolean;
};

export type ArticleSummary = {
  slug: string;
  title: string;
  authors: Author[];
  article_type: string | null;
  edition: string | null;
  pages: string;
  doi: string | null;
  published_at: string | null;
  status: string;
};

export type ArticleDetail = Omit<ArticleSummary, "edition"> & {
  edition: EditionSummary | null;
  venue: {
    slug: string;
    name: string;
    short_name: string;
    issn_online: string;
    issn_print: string;
    publisher: string;
  };
  abstract: string;
  keywords: string[];
  language: string;
  doi_url: string;
  pdf_url: string;
  nepjol_url: string;
  first_page: number | null;
  last_page: number | null;
  received_at: string | null;
  revised_at: string | null;
  accepted_at: string | null;
  license: string;
  rights: string;
  references: string;
  version: number;
  source: string;
};

export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };
