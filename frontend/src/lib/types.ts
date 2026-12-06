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
  icon: string | null;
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
  article_types: ArticleTypeOption[];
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

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type ArticleTypeOption = {
  id: number;
  name: string;
  word_limit: number | null;
};

export type SubmissionStatus =
  | "draft"
  | "submitted"
  | "screening"
  | "returned_to_author"
  | "desk_rejected"
  | "under_review"
  | "revision_requested"
  | "accepted"
  | "rejected"
  | "copyediting"
  | "proofing"
  | "ready"
  | "sent_to_nepjol"
  | "published"
  | "withdrawn";

export type SubmissionSummary = {
  id: number;
  reference_code: string | null;
  title: string;
  status: SubmissionStatus;
  status_label: string;
  journal: { slug: string; name: string; short_name: string };
  call: { slug: string; title: string } | null;
  submitted_at: string | null;
  updated_at: string;
  created_at: string;
};

export type SubmissionAuthor = {
  id?: number;
  given_name: string;
  family_name: string;
  email: string;
  affiliation: string;
  country: string;
  orcid_id: string;
  is_corresponding: boolean;
};

export type SubmissionFile = {
  id: number;
  kind: string;
  kind_label: string;
  round: number;
  original_name: string;
  size_bytes: number;
  mime_type: string;
  created_at: string;
  download_url: string;
};

export type SubmissionEvent = {
  event: string;
  from_status: string;
  to_status: string;
  to_status_label: string;
  message: string;
  from_author: boolean;
  created_at: string;
};

export type Submission = SubmissionSummary & {
  article_type: number | null;
  article_type_name: string;
  abstract: string;
  keywords: string[];
  language: string;
  references: string;
  cover_letter: string;
  funding_statement: string;
  conflict_of_interest: string;
  ethics_statement: string;
  data_availability: string;
  declared_original: boolean;
  declared_authors_agree: boolean;
  license_agreed_at: string | null;
  current_round: number;
  revised_at: string | null;
  accepted_at: string | null;
  authors: SubmissionAuthor[];
  files: SubmissionFile[];
  events: SubmissionEvent[];
  is_author_editable: boolean;
  can_withdraw: boolean;
  can_message: boolean;
  required_files: string[];
  review_mode: "double_blind" | "single_blind" | "open";
  upload_round: number;
};

export type Problem = { field: string; message: string };

export type Me = {
  id: number;
  email: string;
  title: string;
  given_name: string;
  family_name: string;
  full_name: string;
  affiliation: string;
  department: string;
  country: string;
  phone: string;
  orcid_id: string | null;
  is_staff: boolean;
  profile_complete: boolean;
};
