"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/format";

export type SelectOption = {
  value: string;
  label: string;
  /** Extra words that find this option when searching, e.g. a country's ISO code. */
  keywords?: string;
};

/** Matches the start of any word, ignoring case and accents: "kor" finds "South Korea". */
function normalise(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Best first: label starts with the text, then an exact keyword, then any word. -1: no match. */
function rank(o: SelectOption, q: string): number {
  const label = normalise(o.label);
  if (label.startsWith(q)) return 0;
  if (o.keywords && normalise(o.keywords).split(/\s+/).includes(q)) return 1;
  if (label.split(/[\s\-(&.,/]+/).some((w) => w.startsWith(q))) return 2;
  return -1;
}

/**
 * The site's dropdown: one look and keyboard behaviour everywhere (arrows, Enter, Escape,
 * Tab). Long lists can be searched by typing; short ones open as a plain list.
 * Controlled (value + onChange) or uncontrolled (defaultValue); with `name` it also sends
 * its value with an ordinary form.
 */
export function Select({
  id,
  label,
  hideLabel,
  name,
  value,
  defaultValue = "",
  onChange,
  options,
  placeholder = "Choose…",
  required,
  error,
  hint,
  searchable,
  noMatch = "Nothing matches",
  className,
}: {
  id: string;
  label: string;
  hideLabel?: boolean;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Type to filter. Default: on for lists longer than 10. */
  searchable?: boolean;
  noMatch?: string;
  className?: string;
}) {
  const listId = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const canSearch = searchable ?? options.length > 10;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const matches = useMemo(() => {
    const q = normalise(query.trim());
    if (!q || !canSearch) return options;
    return options
      .map((o) => [rank(o, q), o] as const)
      .filter(([r]) => r >= 0)
      .sort((a, b) => a[0] - b[0])
      .map(([, o]) => o);
  }, [query, options, canSearch]);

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

  const selected = options.find((o) => o.value === current);
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  function openList() {
    const i = options.findIndex((o) => o.value === current);
    setQuery("");
    setActive(i >= 0 ? i : 0);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    setQuery("");
  }
  function pick(v: string) {
    if (value === undefined) setInner(v);
    onChange?.(v);
    close();
  }

  return (
    <div ref={wrap} className={cn("relative", className)}>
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
      {name && <input type="hidden" name={name} value={current} />}
      <div className={cn("relative", !hideLabel && "mt-1")}>
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete={canSearch ? "list" : "none"}
          aria-invalid={!!error}
          aria-required={required}
          aria-describedby={describedBy}
          aria-activedescendant={
            open && matches[active] ? `${listId}-${active}` : undefined
          }
          autoComplete="off"
          readOnly={!canSearch}
          placeholder={open && canSearch ? "Type to search" : placeholder}
          value={open && canSearch ? query : (selected?.label ?? "")}
          onFocus={() => canSearch && openList()}
          onClick={() => (open ? !canSearch && close() : openList())}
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
            } else if (e.key === "Enter" || (e.key === " " && !canSearch)) {
              if (open) {
                e.preventDefault();
                if (matches[active]) pick(matches[active].value);
              } else if (!canSearch) {
                e.preventDefault();
                openList();
              }
            } else if (e.key === "Escape" || e.key === "Tab") {
              close();
            }
          }}
          className={cn(
            "block w-full rounded-md border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm shadow-sm",
            "placeholder:text-slate-400 focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none",
            !canSearch && "cursor-pointer caret-transparent",
            error && "border-red-500",
          )}
        />
        <ChevronDown
          className={cn(
            "pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400 transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </div>
      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-64 w-full min-w-48 overflow-auto rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg"
        >
          {matches.length === 0 && (
            <li className="px-3 py-2 text-slate-500">
              {noMatch} “{query}”
            </li>
          )}
          {matches.map((o, i) => (
            <li
              key={o.value || "_empty"}
              id={`${listId}-${i}`}
              data-index={i}
              role="option"
              aria-selected={o.value === current}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o.value)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 px-3 py-1.5",
                i === active ? "bg-brand-50 text-brand-900" : "text-slate-700",
              )}
            >
              {o.label}
              {o.value === current && (
                <Check className="size-4 shrink-0 text-brand-700" aria-hidden />
              )}
            </li>
          ))}
        </ul>
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
