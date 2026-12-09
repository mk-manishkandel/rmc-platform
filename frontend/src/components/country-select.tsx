"use client";

import { Select, type SelectOption } from "@/components/select";
import { COUNTRIES } from "@/lib/countries";

// The ISO code is a keyword, so typing "np" or "us" finds the country too.
const OPTIONS: SelectOption[] = COUNTRIES.map(([code, name]) => ({
  value: code,
  label: name,
  keywords: code,
}));

/** Searchable country picker. Value is an ISO 3166-1 alpha-2 code. */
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
  return (
    <Select
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      options={OPTIONS}
      required={required}
      error={error}
      searchable
      placeholder="Search for a country"
      noMatch="No country matches"
    />
  );
}
