"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";
import { COUNTRIES } from "@/lib/countries";
import { cn } from "@/lib/format";

/** Countries that have a dialling code, as [ISO code, name, "+977"]. */
const DIAL: [string, string, string][] = COUNTRIES.filter(([code]) =>
  isSupportedCountry(code),
).map(([code, name]) => [
  code,
  name,
  `+${getCountryCallingCode(code as CountryCode)}`,
]);

const dialOf = (code: string) => DIAL.find(([c]) => c === code)?.[2] ?? "+977";

function normalise(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Split a stored number ("+9779812345678") into its country and national number. */
function split(value: string, fallback: string): [string, string] {
  const parsed = value ? parsePhoneNumberFromString(value) : undefined;
  if (parsed?.country) return [parsed.country, parsed.nationalNumber];
  if (parsed) {
    const match = DIAL.find(
      ([, , dial]) => dial === `+${parsed.countryCallingCode}`,
    );
    if (match) return [match[0], parsed.nationalNumber];
  }
  return [fallback, value.replace(/^\+/, "")];
}

/**
 * Phone number with a searchable country-code picker. `value` and `onChange` use
 * the full international number, e.g. "+9779812345678" ("" when empty).
 */
export function PhoneInput({
  id,
  label,
  value,
  onChange,
  defaultCountry = "NP",
  required,
  error,
  hideLabel,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultCountry?: string;
  required?: boolean;
  error?: string;
  /** Keep the label for screen readers only (e.g. in a row of placeholder-labelled inputs). */
  hideLabel?: boolean;
  placeholder?: string;
}) {
  const [initial] = useState(() => split(value, defaultCountry));
  const [country, setCountry] = useState(initial[0]);
  const [national, setNational] = useState(initial[1]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const number = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = normalise(query.trim());
    if (!q) return DIAL;
    const digits = q.replace(/^\+/, "");
    // Best first: name starts with the text, then exact ISO code, dialling code, any word.
    const rank = ([code, name, dial]: [string, string, string]) => {
      const n = normalise(name);
      if (n.startsWith(q)) return 0;
      if (code.toLowerCase() === q) return 1;
      if (/^\d+$/.test(digits) && dial.slice(1).startsWith(digits)) return 2;
      if (n.split(/[\s\-(&.]+/).some((w) => w.startsWith(q))) return 3;
      return -1;
    };
    return DIAL.map((c) => [rank(c), c] as const)
      .filter(([r]) => r >= 0)
      .sort((a, b) => a[0] - b[0])
      .map(([, c]) => c);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);

  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const emit = (code: string, typed: string) => {
    const digits = typed.replace(/\D/g, "").replace(/^0+/, "");
    onChange(digits ? `${dialOf(code)}${digits}` : "");
  };

  function openList() {
    const i = DIAL.findIndex(([c]) => c === country);
    setQuery("");
    setActive(i >= 0 ? i : 0);
    setOpen(true);
  }
  function pick(code: string) {
    setCountry(code);
    emit(code, national);
    setOpen(false);
    number.current?.focus();
  }

  return (
    <div ref={wrap} className="relative">
      <label
        htmlFor={id}
        className={cn(
          "block text-sm font-medium text-slate-700",
          hideLabel && "sr-only",
        )}
      >
        {label}
        {required && <span className="text-red-600"> *</span>}
      </label>
      <div
        className={cn(
          "flex rounded-md border border-slate-300 shadow-sm focus-within:border-brand-600 focus-within:ring-1 focus-within:ring-brand-600",
          !hideLabel && "mt-1",
          error && "border-red-500",
        )}
      >
        <button
          ref={trigger}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Country code: ${DIAL.find(([c]) => c === country)?.[1] ?? country} ${dialOf(country)}`}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && !open) {
              e.preventDefault();
              openList();
            }
          }}
          className="flex shrink-0 items-center gap-1 rounded-l-md border-r border-slate-300 bg-slate-50 pr-2 pl-3 text-sm text-slate-900 hover:bg-slate-100 focus:outline-none"
        >
          {country} {dialOf(country)}
          <ChevronDown className="size-4 text-slate-400" aria-hidden />
        </button>
        <input
          ref={number}
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={
            placeholder ?? (country === "NP" ? "98XXXXXXXX" : "Phone number")
          }
          value={national}
          onChange={(e) => {
            setNational(e.target.value);
            emit(country, e.target.value);
          }}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "min-w-0 flex-1 rounded-r-md border-0 bg-transparent px-3 text-sm focus:ring-0 focus:outline-none",
            hideLabel ? "py-1.5" : "py-2",
          )}
        />
      </div>

      {open && (
        <div className="absolute z-30 mt-1 w-full max-w-sm min-w-72 rounded-md border border-slate-200 bg-white shadow-lg">
          <div className="relative border-b border-slate-100 p-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              ref={search}
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-label="Search country or code"
              aria-activedescendant={
                matches[active] ? `${listId}-${matches[active][0]}` : undefined
              }
              autoComplete="off"
              placeholder="Search country or code"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, matches.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (matches[active]) pick(matches[active][0]);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setOpen(false);
                  trigger.current?.focus();
                } else if (e.key === "Tab") setOpen(false);
              }}
              className="block w-full rounded-md border border-slate-300 py-1.5 pr-3 pl-8 text-sm focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none"
            />
          </div>
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label="Country codes"
            className="max-h-64 overflow-auto py-1 text-sm"
          >
            {matches.length === 0 && (
              <li className="px-3 py-2 text-slate-500">
                No country matches “{query}”
              </li>
            )}
            {matches.map(([code, name, dial], i) => (
              <li
                key={code}
                id={`${listId}-${code}`}
                data-index={i}
                role="option"
                aria-selected={code === country}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(code)}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 px-3 py-1.5",
                  i === active
                    ? "bg-brand-50 text-brand-900"
                    : "text-slate-700",
                )}
              >
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <span className="shrink-0 text-slate-500 tabular-nums">
                  {dial}
                </span>
                <Check
                  className={cn(
                    "size-4 shrink-0 text-brand-700",
                    code !== country && "invisible",
                  )}
                  aria-hidden
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
