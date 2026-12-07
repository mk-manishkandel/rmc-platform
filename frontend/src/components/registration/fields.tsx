"use client";

import type { ComponentProps, ReactNode } from "react";
import { CountrySelect } from "@/components/country-select";
import { Field } from "@/components/ui";
import { cn } from "@/lib/format";
import { wordCount } from "@/lib/registrations";

export type RegForm = {
  phone: string;
  affiliation: string;
  designation: string;
  country: string;
  mode: "in_person" | "online";
  track: string;
  title: string;
  presenter: string;
  authors: string;
  keywords: string;
  abstract: string;
};

export const EMPTY_FORM: RegForm = {
  phone: "",
  affiliation: "",
  designation: "",
  country: "",
  mode: "in_person",
  track: "",
  title: "",
  presenter: "",
  authors: "",
  keywords: "",
  abstract: "",
};

const inputCls =
  "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm " +
  "focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

function Label({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium text-slate-700"
    >
      {children}
      {required && <span className="text-red-600"> *</span>}
    </label>
  );
}

function Err({ id, msg }: { id: string; msg?: string }) {
  return msg ? (
    <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
      {msg}
    </p>
  ) : null;
}

export function TextArea({
  label,
  hint,
  error,
  ...props
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
} & ComponentProps<"textarea">) {
  const id = props.id ?? props.name ?? label;
  return (
    <div>
      <Label htmlFor={id} required={props.required}>
        {label}
      </Label>
      <textarea
        id={id}
        className={cn(inputCls, error && "border-red-500")}
        aria-invalid={!!error}
        {...props}
      />
      {hint && !error && (
        <div className="mt-1 text-xs text-slate-500">{hint}</div>
      )}
      <Err id={id} msg={error} />
    </div>
  );
}

export function RegFields({
  value,
  onChange,
  errors,
  presents,
  topics,
  abstractWords,
  personal = true,
}: {
  value: RegForm;
  onChange: (v: RegForm) => void;
  errors: Record<string, string[]>;
  presents: boolean;
  topics: string[];
  abstractWords: number;
  personal?: boolean;
}) {
  const set = (k: keyof RegForm) => (v: string) =>
    onChange({ ...value, [k]: v });
  const ev = (k: keyof RegForm) => ({
    name: k,
    value: value[k],
    onChange: (e: { target: { value: string } }) => set(k)(e.target.value),
    error: errors[k]?.[0],
  });
  const words = wordCount(value.abstract);

  return (
    <div className="space-y-10">
      {personal && (
        <fieldset className="space-y-4">
          <legend className="text-lg font-semibold text-slate-900">
            Your details
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Institution / affiliation"
              required
              {...ev("affiliation")}
            />
            <Field
              label="Designation"
              hint="e.g. Assistant Professor, MBA student"
              {...ev("designation")}
            />
            <Field
              label="Phone"
              type="tel"
              required
              hint="With country code, e.g. +977 98…"
              {...ev("phone")}
            />
            <CountrySelect
              id="country"
              label="Country"
              required
              value={value.country}
              onChange={set("country")}
              error={errors.country?.[0]}
            />
          </div>
          <div>
            <span className="block text-sm font-medium text-slate-700">
              How will you attend?
            </span>
            <div className="mt-2 flex flex-wrap gap-3">
              {(
                [
                  ["in_person", "In person"],
                  ["online", "Online"],
                ] as const
              ).map(([v, l]) => (
                <label
                  key={v}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-sm ring-1",
                    value.mode === v
                      ? "bg-brand-50 text-brand-800 ring-brand-300"
                      : "ring-slate-200 hover:bg-slate-50",
                  )}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={v}
                    checked={value.mode === v}
                    onChange={() => onChange({ ...value, mode: v })}
                    className="accent-brand-700"
                  />
                  {l}
                </label>
              ))}
            </div>
          </div>
        </fieldset>
      )}

      {presents && (
        <fieldset className="space-y-4">
          <legend className="text-lg font-semibold text-slate-900">
            Your paper
          </legend>
          {topics.length > 0 && (
            <div>
              <Label htmlFor="track">Track / theme</Label>
              <select
                id="track"
                className={inputCls}
                value={value.track}
                onChange={(e) => set("track")(e.target.value)}
              >
                <option value="">Choose a track…</option>
                {topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          )}
          <Field label="Paper title" required {...ev("title")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Presenter"
              required
              hint="Who will present the paper"
              {...ev("presenter")}
            />
            <Field
              label="All authors"
              hint="In order, e.g. Asha Rai, Ram Thapa and Sita KC"
              {...ev("authors")}
            />
          </div>
          <Field
            label="Keywords"
            hint="3–6, separated by commas"
            {...ev("keywords")}
          />
          <TextArea
            label="Abstract"
            required
            rows={10}
            {...ev("abstract")}
            hint={
              <span
                className={cn(
                  words > abstractWords && "font-medium text-red-600",
                )}
              >
                {words} / {abstractWords} words
              </span>
            }
          />
        </fieldset>
      )}
    </div>
  );
}
