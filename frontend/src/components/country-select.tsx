"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { COUNTRIES, countryName } from "@/lib/countries";
import { cn } from "@/lib/format";

/** Matches the start of any word, ignoring case and accents: "kor" finds "South Korea". */
function normalise(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Searchable country picker (combobox). Value is an ISO 3166-1 alpha-2 code. */
export function CountrySelect({
  id,
  label,
  value,
  onChange,
  required,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (code: string) => void;
  required?: boolean;
  error?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const matches = useMemo(() => {
    const q = normalise(query.trim());
    if (!q) return COUNTRIES;
    // Best first: name starts with the text, then exact ISO code, then any word.
    const rank = ([code, name]: [string, string]) => {
      const n = normalise(name);
      if (n.startsWith(q)) return 0;
      if (code.toLowerCase() === q) return 1;
      if (n.split(/[\s\-(&.]+/).some((w) => w.startsWith(q))) return 2;
      return -1;
    };
    return COUNTRIES.map((c) => [rank(c), c] as const)
      .filter(([r]) => r >= 0)
      .sort((a, b) => a[0] - b[0])
      .map(([, c]) => c);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  });

  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function openList() {
    const i = COUNTRIES.findIndex(([c]) => c === value);
    setQuery("");
    setActive(i >= 0 ? i : 0);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    setQuery("");
  }
  function pick(code: string) {
    onChange(code);
    close();
  }

  return (
    <div ref={wrap} className="relative">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </label>
      <div className="relative mt-1">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={!!error}
          aria-activedescendant={
            open && matches[active]
              ? `${listId}-${matches[active][0]}`
              : undefined
          }
          autoComplete="off"
          placeholder="Search for a country"
          value={open ? query : value ? countryName(value) : ""}
          onFocus={openList}
          onClick={() => !open && openList()}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!open) openList();
              else setActive((a) => Math.min(a + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && open) {
              e.preventDefault();
              if (matches[active]) pick(matches[active][0]);
            } else if (e.key === "Escape" || e.key === "Tab") {
              close();
            }
          }}
          className={cn(
            "block w-full rounded-md border border-slate-300 py-2 pr-9 pl-3 text-sm shadow-sm",
            "focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none",
            error && "border-red-500",
          )}
        />
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
      </div>
      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg"
        >
          {matches.length === 0 && (
            <li className="px-3 py-2 text-slate-500">
              No country matches “{query}”
            </li>
          )}
          {matches.map(([code, name], i) => (
            <li
              key={code}
              id={`${listId}-${code}`}
              data-index={i}
              role="option"
              aria-selected={code === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(code)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center justify-between px-3 py-1.5",
                i === active ? "bg-brand-50 text-brand-900" : "text-slate-700",
              )}
            >
              {name}
              {code === value && (
                <Check className="size-4 text-brand-700" aria-hidden />
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
