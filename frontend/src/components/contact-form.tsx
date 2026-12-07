"use client";

import { CheckCircle2, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { cn } from "@/lib/format";
import { Alert, Button, Field } from "./ui";

export const TOPICS = [
  ["submission", "A paper I submitted"],
  ["submitting", "Submitting a paper"],
  ["account", "My account or personal data"],
  ["conference", "Conferences and events"],
  ["reviewing", "Reviewing or collaboration"],
  ["other", "Something else"],
] as const;

type Topic = (typeof TOPICS)[number][0];

const MIN = 20;
const MAX = 5000;

const input =
  "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-600 focus:ring-1 focus:ring-brand-600 focus:outline-none";

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  topic: "" as Topic | "",
  subject: "",
  message: "",
  website: "", // honeypot: hidden from people, bots fill it in
};

export function ContactForm({ topic }: { topic?: string }) {
  const initialTopic = TOPICS.some(([t]) => t === topic)
    ? (topic as Topic)
    : "";
  const [form, setForm] = useState({ ...EMPTY, topic: initialTopic });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  // Signed in: fill in name and email from the profile.
  useEffect(() => {
    api<{ full_name: string; email: string; phone: string }>(
      "GET",
      "/me/",
    ).then((r) => {
      if (!r.ok) return;
      setForm((f) => ({
        ...f,
        name: f.name || r.data.full_name,
        email: f.email || r.data.email,
        phone: f.phone || r.data.phone || "",
      }));
    });
  }, []);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setErrors({});
    const r = await api("POST", "/contact/", form);
    setBusy(false);
    if (r.ok) {
      setSent(true);
      return;
    }
    if (r.status === 429) {
      setError(
        "You have sent several messages in a short time. Please wait a while, or email us directly.",
      );
      return;
    }
    setErrors(r.fields);
    setError(
      Object.keys(r.fields).length
        ? "Please check the highlighted fields."
        : r.error,
    );
  }

  if (sent) {
    return (
      <div
        className="rounded-xl border border-emerald-200 bg-emerald-50 p-6"
        role="status"
      >
        <CheckCircle2 className="size-6 text-emerald-600" aria-hidden />
        <h3 className="mt-3 font-semibold text-slate-900">
          Thank you, your message has been sent
        </h3>
        <p className="mt-1 text-sm text-slate-700">
          The Research Management Cell will reply to{" "}
          <strong>{form.email}</strong>. Replies usually take a few working
          days.
        </p>
        <button
          type="button"
          onClick={() => {
            setForm((f) => ({
              ...EMPTY,
              name: f.name,
              email: f.email,
              phone: f.phone,
            }));
            setSent(false);
          }}
          className="mt-4 text-sm font-medium text-brand-700 hover:underline"
        >
          Send another message
        </button>
      </div>
    );
  }

  const err = (k: string) => errors[k]?.[0];
  const len = form.message.trim().length;

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-5 rounded-xl border border-slate-200 p-6"
    >
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Your name"
          name="name"
          autoComplete="name"
          required
          maxLength={120}
          value={form.name}
          onChange={set("name")}
          error={err("name")}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={form.email}
          onChange={set("email")}
          error={err("email")}
          hint="We reply to this address."
        />
        <Field
          label="Phone (optional)"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={30}
          value={form.phone}
          onChange={set("phone")}
          error={err("phone")}
        />
        <div>
          <label
            htmlFor="topic"
            className="block text-sm font-medium text-slate-700"
          >
            Topic <span className="text-red-600">*</span>
          </label>
          <select
            id="topic"
            name="topic"
            required
            className={cn(
              input,
              !form.topic && "text-slate-500",
              err("topic") && "border-red-500",
            )}
            value={form.topic}
            onChange={set("topic")}
            aria-invalid={!!err("topic")}
          >
            <option value="" disabled>
              Choose a topic…
            </option>
            {TOPICS.map(([value, label]) => (
              <option key={value} value={value} className="text-slate-900">
                {label}
              </option>
            ))}
          </select>
          {err("topic") && (
            <p className="mt-1 text-xs text-red-600">Please choose a topic.</p>
          )}
        </div>
      </div>
      {form.topic === "submission" && (
        <p className="-mt-1 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
          Include the paper&apos;s reference code (for example
          BICJOM-2027-0012). To ask for a change to a submitted paper, use
          “Request a change” on the submission page instead.
        </p>
      )}
      <Field
        label="Subject"
        name="subject"
        required
        maxLength={200}
        value={form.subject}
        onChange={set("subject")}
        error={err("subject")}
      />
      <div>
        <label
          htmlFor="message"
          className="block text-sm font-medium text-slate-700"
        >
          Message <span className="text-red-600">*</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={7}
          required
          maxLength={MAX}
          className={cn(input, err("message") && "border-red-500")}
          value={form.message}
          onChange={set("message")}
          aria-invalid={!!err("message")}
          aria-describedby="message-help"
        />
        <p
          id="message-help"
          className={cn(
            "mt-1 text-xs",
            err("message") ? "text-red-600" : "text-slate-500",
          )}
        >
          {err("message") ??
            (len < MIN
              ? `At least ${MIN} characters (${len} so far).`
              : `${len.toLocaleString()} / ${MAX.toLocaleString()} characters`)}
        </p>
      </div>
      {/* Honeypot, hidden from people and screen readers. */}
      <div
        aria-hidden
        className="absolute -left-[9999px] h-px w-px overflow-hidden"
      >
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={set("website")}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500">
          We use these details only to answer you (see the{" "}
          <a href="/privacy" className="text-brand-700 hover:underline">
            Privacy Policy
          </a>
          ).
        </p>
        <Button type="submit" disabled={busy}>
          <Send className="size-4" aria-hidden />{" "}
          {busy ? "Sending…" : "Send message"}
        </Button>
      </div>
    </form>
  );
}
