import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Author } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kathmandu",
});

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00+05:45` : iso);
  return Number.isNaN(d.getTime()) ? "" : dateFmt.format(d);
}

export function authorLine(authors: Author[]): string {
  return authors.map((a) => a.full_name).join(", ");
}

/** APA 7 style reference. */
export function apaCitation(a: {
  authors: Author[];
  published_at: string | null;
  title: string;
  journal: string;
  volume?: number | null;
  issue?: number | null;
  pages?: string;
  doi?: string | null;
}): string {
  const names = a.authors.map((x) => {
    const initials = x.given_name
      .split(/[\s-]+/)
      .filter(Boolean)
      .map((p) => `${p[0]}.`)
      .join(" ");
    return x.family_name ? `${x.family_name}, ${initials}` : x.given_name;
  });
  const who =
    names.length <= 1
      ? names.join("")
      : `${names.slice(0, -1).join(", ")}, & ${names[names.length - 1]}`;
  const year = a.published_at ? a.published_at.slice(0, 4) : "n.d.";
  const vol = a.volume ? `, ${a.volume}` : "";
  const iss = a.issue ? `(${a.issue})` : "";
  const pages = a.pages ? `, ${a.pages}` : "";
  const doi = a.doi ? ` https://doi.org/${a.doi}` : "";
  return `${who} (${year}). ${a.title}. ${a.journal}${vol}${iss}${pages}.${doi}`;
}

export function bibtex(a: {
  slug: string;
  authors: Author[];
  published_at: string | null;
  title: string;
  journal: string;
  volume?: number | null;
  issue?: number | null;
  pages?: string;
  doi?: string | null;
  issn?: string;
}): string {
  const key = `${a.authors[0]?.family_name ?? "article"}${a.published_at?.slice(0, 4) ?? ""}`
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const fields: [string, string | number | null | undefined][] = [
    ["title", a.title],
    ["author", a.authors.map((x) => `${x.family_name}, ${x.given_name}`).join(" and ")],
    ["journal", a.journal],
    ["year", a.published_at?.slice(0, 4)],
    ["volume", a.volume],
    ["number", a.issue],
    ["pages", a.pages?.replace("–", "--")],
    ["doi", a.doi],
    ["issn", a.issn],
  ];
  const body = fields
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `  ${k} = {${v}}`)
    .join(",\n");
  return `@article{${key},\n${body}\n}`;
}
