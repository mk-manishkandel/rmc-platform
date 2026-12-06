"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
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
 * Phone number with a country-code picker. `value` and `onChange` use the full
 * international number, e.g. "+9779812345678" ("" when the number is empty).
 */
export function PhoneInput({
  id,
  label,
  value,
  onChange,
  defaultCountry = "NP",
  required,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultCountry?: string;
  required?: boolean;
  error?: string;
}) {
  const [initial] = useState(() => split(value, defaultCountry));
  const [country, setCountry] = useState(initial[0]);
  const [national, setNational] = useState(initial[1]);
  const dial = useMemo(
    () => DIAL.find(([code]) => code === country)?.[2] ?? "+977",
    [country],
  );

  const emit = (code: string, number: string) => {
    const digits = number.replace(/\D/g, "").replace(/^0+/, "");
    const d = DIAL.find(([c]) => c === code)?.[2] ?? "+977";
    onChange(digits ? `${d}${digits}` : "");
  };

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </label>
      <div
        className={cn(
          "mt-1 flex rounded-md border border-slate-300 shadow-sm focus-within:border-brand-600 focus-within:ring-1 focus-within:ring-brand-600",
          error && "border-red-500",
        )}
      >
        {/* The real <select> is invisible on top of a compact "NP +977" label. */}
        <div className="relative flex shrink-0 items-center gap-1 rounded-l-md border-r border-slate-300 bg-slate-50 pr-2 pl-3 text-sm text-slate-900">
          <span>
            {country} {dial}
          </span>
          <ChevronDown className="size-4 text-slate-400" aria-hidden />
          <select
            aria-label="Country code"
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              emit(e.target.value, national);
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {DIAL.map(([code, name, d]) => (
              <option key={code} value={code}>
                {name} ({d})
              </option>
            ))}
          </select>
        </div>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={country === "NP" ? "98XXXXXXXX" : "Phone number"}
          value={national}
          onChange={(e) => {
            setNational(e.target.value);
            emit(country, e.target.value);
          }}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-w-0 flex-1 rounded-r-md border-0 bg-transparent px-3 py-2 text-sm focus:ring-0 focus:outline-none"
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
