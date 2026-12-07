import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import {
  type ConferenceSummary,
  type Person,
  photoUrl,
} from "@/lib/conferences";
import { cn } from "@/lib/format";

/** "Prof. Dr. Bed Raj KC" -> "BK": skip honorifics, first and last word. */
function initials(name: string) {
  const words = name
    .replace(/,.*$/, "")
    .split(/\s+/)
    .filter((w) => w && !/^(prof|dr|assoc|mr|ms|mrs|er)\.?$/i.test(w));
  const pick = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return pick.map((w) => w[0]?.toUpperCase()).join("");
}

export function Avatar({
  person,
  size = "md",
}: {
  person: Person;
  size?: "md" | "lg";
}) {
  const cls = size === "lg" ? "size-20" : "size-12";
  if (person.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small, pre-sized portraits
      <img
        src={photoUrl(person.photo)}
        alt=""
        width={240}
        height={240}
        loading="lazy"
        className={cn(cls, "shrink-0 rounded-full bg-slate-100 object-cover")}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        cls,
        "flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold text-brand-700",
        size === "lg" ? "text-xl" : "text-sm",
      )}
    >
      {initials(person.name)}
    </span>
  );
}

export function PersonCard({ person }: { person: Person }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <Avatar person={person} />
      <div className="min-w-0">
        <p className="font-medium text-slate-900">{person.name}</p>
        {person.role && (
          <p className="text-sm font-medium text-brand-700">{person.role}</p>
        )}
        {person.affiliation && (
          <p className="text-sm text-slate-500">{person.affiliation}</p>
        )}
      </div>
    </div>
  );
}

export function ConferenceCard({ conf }: { conf: ConferenceSummary }) {
  return (
    <Link
      href={`/conferences/${conf.slug}`}
      className="group grid gap-5 rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-brand-300 hover:bg-brand-50/30 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-8"
    >
      <div className="flex items-baseline gap-3 sm:block">
        <p className="font-serif text-4xl font-semibold text-brand-800">
          {conf.year}
        </p>
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase sm:mt-1">
          {conf.short}
        </p>
      </div>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-brand-700">
          {conf.edition}
          {conf.upcoming && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              Upcoming
            </span>
          )}
          {conf.registrationOpen && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
              Registration open
            </span>
          )}
        </p>
        <h3 className="mt-1 font-serif text-xl font-semibold text-slate-900 group-hover:text-brand-800">
          {conf.name}
        </h3>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4 text-slate-400" aria-hidden />
            {conf.dates.replace(/ \(.*\)$/, "")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4 text-slate-400" aria-hidden />
            {conf.venue.replace(/, Nepal$/, "")}
          </span>
        </p>
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {conf.stats.slice(0, 3).map(([value, label]) => (
            <div key={label} className="flex items-baseline gap-1.5">
              <dt className="sr-only">{label}</dt>
              <dd className="font-semibold text-slate-900">{value}</dd>
              <span className="text-slate-500" aria-hidden>
                {label.toLowerCase()}
              </span>
            </div>
          ))}
        </dl>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700">
          {conf.upcoming
            ? conf.registrationOpen
              ? "Details and registration"
              : "Details"
            : conf.hasSessions
              ? "Programme, speakers and committees"
              : "Speakers and highlights"}{" "}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}
