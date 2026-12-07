"use client";

import type { ComponentProps, ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { CountrySelect } from "@/components/country-select";
import { PhoneInput } from "@/components/phone-input";
import { Field } from "@/components/ui";
import { cn } from "@/lib/format";
import { type Author, isAttending, wordCount } from "@/lib/registrations";

export type RegForm = {
  phone: string;
  affiliation: string;
  designation: string;
  country: string;
  mode: "in_person" | "online";
  track: string;
  title: string;
  authorList: Author[];
  keywords: string;
  abstract: string;
};

let lastUid = 0;
/** A client-side key for an author row (not sent to the server). */
export const newUid = () => `a${++lastUid}`;
export const withUids = (list: Author[]) =>
  list.map((a) => ({ ...a, uid: a.uid ?? newUid() }));

type TextKey = Exclude<keyof RegForm, "authorList">;

export const EMPTY_AUTHOR: Author = {
  name: "",
  affiliation: "",
  email: "",
  phone: "",
  presenter: false,
  attending: false,
};

export const EMPTY_FORM: RegForm = {
  phone: "",
  affiliation: "",
  designation: "",
  country: "",
  mode: "in_person",
  track: "",
  title: "",
  authorList: [
    { ...EMPTY_AUTHOR, presenter: true, attending: true, uid: "a0" },
  ],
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
  priceEach,
}: {
  value: RegForm;
  onChange: (v: RegForm) => void;
  errors: Record<string, string[]>;
  presents: boolean;
  topics: string[];
  abstractWords: number;
  personal?: boolean;
  /** The fee per person, for the note on attending authors. */
  priceEach?: string;
}) {
  const set = (k: TextKey) => (v: string) => onChange({ ...value, [k]: v });
  const ev = (k: TextKey) => ({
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
            <PhoneInput
              id="phone"
              label="Phone"
              required
              value={value.phone}
              defaultCountry={value.country || "NP"}
              onChange={set("phone")}
              error={errors.phone?.[0]}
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
          <AuthorsEditor
            value={value.authorList}
            onChange={(authorList) => onChange({ ...value, authorList })}
            errors={errors.authorList}
            priceEach={priceEach}
          />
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

const cellCls =
  "block w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm shadow-sm " +
  "focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

/** The paper's authors, in order, with each one's institution and contacts; one presents. */
function AuthorsEditor({
  value,
  onChange,
  errors,
  priceEach,
}: {
  value: Author[];
  onChange: (v: Author[]) => void;
  errors?: string[];
  priceEach?: string;
}) {
  const update = (i: number, patch: Partial<Author>) =>
    onChange(value.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const choosePresenter = (i: number) =>
    onChange(
      value.map((a, j) => ({
        ...a,
        presenter: j === i,
        // The old presenter stays ticked as attending; untick them if they are not coming.
        attending: j === i || isAttending(a),
      })),
    );
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const remove = (i: number) => {
    const next = value.filter((_, j) => j !== i);
    if (value[i].presenter && next[0])
      next[0] = { ...next[0], presenter: true, attending: true };
    onChange(next);
  };

  return (
    <div>
      <span className="block text-sm font-medium text-slate-700">
        Authors <span className="text-red-600">*</span>
      </span>
      <p className="mt-0.5 text-xs text-slate-500">
        In the order they appear on the paper. Choose who presents; the
        presenter&apos;s phone is required. Every author&apos;s details are
        needed for the proceedings.
      </p>
      <div className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
        <strong>The registration fee is per person.</strong> Tick{" "}
        <em>Attending</em> for each co-author who will come to the conference:
        the fee{priceEach ? ` (${priceEach})` : ""} is charged for the presenter
        and for each attending co-author. Authors who are not attending are
        listed in the proceedings only.
      </div>
      <ol className="mt-3 space-y-3">
        {value.map((a, i) => (
          <li
            key={a.uid ?? i}
            className={cn(
              "rounded-lg p-3 ring-1",
              a.presenter
                ? "bg-brand-50/50 ring-brand-200"
                : "bg-white ring-slate-200",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Author {i + 1}
              </span>
              <div className="flex items-center gap-1">
                <label className="mr-2 inline-flex cursor-pointer items-center gap-1.5 text-sm text-slate-700">
                  <input
                    type="radio"
                    name="presenter"
                    checked={a.presenter}
                    onChange={() => choosePresenter(i)}
                    className="accent-brand-700"
                  />
                  Presenter
                </label>
                <label
                  className={cn(
                    "mr-2 inline-flex items-center gap-1.5 text-sm text-slate-700",
                    a.presenter ? "cursor-not-allowed" : "cursor-pointer",
                  )}
                  title={
                    a.presenter ? "The presenter always attends" : undefined
                  }
                >
                  <input
                    type="checkbox"
                    checked={isAttending(a)}
                    disabled={a.presenter}
                    onChange={(e) => update(i, { attending: e.target.checked })}
                    className="accent-brand-700"
                  />
                  Attending
                </label>
                <IconBtn
                  label="Move up"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp className="size-4" />
                </IconBtn>
                <IconBtn
                  label="Move down"
                  disabled={i === value.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown className="size-4" />
                </IconBtn>
                <IconBtn
                  label="Remove author"
                  disabled={value.length === 1}
                  onClick={() => remove(i)}
                  danger
                >
                  <Trash2 className="size-4" />
                </IconBtn>
              </div>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["name", "Full name", "text"],
                  ["affiliation", "Institution", "text"],
                  ["email", "Email", "email"],
                ] as const
              ).map(([key, label, type]) => (
                <input
                  key={key}
                  type={type}
                  aria-label={`Author ${i + 1} ${label}`}
                  placeholder={label}
                  value={a[key]}
                  onChange={(e) => update(i, { [key]: e.target.value })}
                  className={cellCls}
                />
              ))}
              <PhoneInput
                id={`author-${a.uid ?? i}-phone`}
                label={`Author ${i + 1} phone`}
                hideLabel
                placeholder={a.presenter ? "Phone" : "Phone (optional)"}
                value={a.phone}
                onChange={(phone) => update(i, { phone })}
              />
            </div>
          </li>
        ))}
      </ol>
      {errors && errors.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-red-600">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {value.length < 15 && (
        <button
          type="button"
          onClick={() =>
            onChange([...value, { ...EMPTY_AUTHOR, uid: newUid() }])
          }
          className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-dashed border-slate-300 px-3 py-1.5 text-sm font-medium text-brand-700 hover:border-brand-300 hover:bg-brand-50"
        >
          <Plus className="size-4" aria-hidden /> Add author
        </button>
      )}
    </div>
  );
}

function IconBtn({
  label,
  children,
  danger,
  ...props
}: {
  label: string;
  danger?: boolean;
  children: ReactNode;
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        "rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent",
        danger && "hover:text-red-600",
      )}
      {...props}
    >
      {children}
    </button>
  );
}
