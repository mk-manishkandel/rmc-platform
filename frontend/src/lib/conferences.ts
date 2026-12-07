/**
 * BIC research conferences.
 *
 * Conferences are entered in the admin (Conferences) and served by the API at
 * /api/v1/conferences/; see lib/api.ts. The four past conferences were moved
 * there from this file, with their sources noted in
 * backend/apps/conferences/data/conferences.json.
 *
 * Photos and uploaded PDFs are served from /api/media/conferences/.
 */

export type Person = {
  name: string;
  role?: string;
  affiliation?: string;
  /** File name in media/conferences/, e.g. "person-sunil-pokharel.webp". */
  photo?: string;
};

/** Authors, title, paper ID, presenter and country; any but the title may be empty. */
export type Paper = [
  authors: string,
  title: string,
  id?: string,
  presenter?: string,
  country?: string,
];

export type Session = {
  number: string;
  title: string;
  when: string;
  room: string;
  chair: string;
  moderator: string;
  online?: boolean;
  papers: Paper[];
};

export type Panel = {
  title: string;
  when: string;
  text?: string;
  moderator: string;
  members: Person[];
};

/** One row of the day programme: time, item, and who leads it. */
export type ProgramItem = [time: string, item: string, who?: string];

export type ConferenceSummary = {
  slug: string;
  edition: string;
  name: string;
  short: string;
  year: number;
  dates: string;
  start: string;
  venue: string;
  stats: [value: string, label: string][];
  /** Has a programme of paper sessions (shown as "Programme, speakers and committees"). */
  hasSessions: boolean;
  /** Not held yet (the API decides, in Nepal time). */
  upcoming: boolean;
  /** Participants can register (and submit an abstract) online. */
  registrationOpen: boolean;
};

export type Conference = ConferenceSummary & {
  theme: string;
  summary: string[];
  topics?: string[];
  objectives: string[];
  support: string;
  guests?: Person[];
  plenaryTitle: string;
  plenary: Person[];
  program?: { day: string; items: ProgramItem[] }[];
  sessions?: Session[];
  panels?: Panel[];
  committees?: { title: string; members: Person[] }[];
  team?: string;
  photos?: string[];
  /** Official documents (proceedings, schedule) on the college website. */
  materials?: { label: string; note: string; href: string }[];
  source: string;
};

export const photoUrl = (file: string) => `/api/media/conferences/${file}`;

const OPTIONAL = [
  "topics",
  "guests",
  "program",
  "sessions",
  "panels",
  "committees",
  "team",
  "photos",
  "materials",
] as const;

/** The API sends empty lists and strings; the pages treat "missing" as "not shown". */
export function tidyConference(c: Conference): Conference {
  const out = { ...c } as Record<string, unknown>;
  for (const k of OPTIONAL) {
    const v = out[k];
    if ((Array.isArray(v) && v.length === 0) || v === "") delete out[k];
  }
  const conf = out as Conference;
  conf.panels = conf.panels?.map((p) => ({ ...p, text: p.text || undefined }));
  return conf;
}
