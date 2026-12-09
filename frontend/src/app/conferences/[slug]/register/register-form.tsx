"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, LogIn } from "lucide-react";
import {
  EMPTY_FORM,
  RegFields,
  type RegForm,
} from "@/components/registration/fields";
import { Alert, Button, ButtonLink, Container } from "@/components/ui";
import { FormPageSkeleton } from "@/components/skeleton";
import { api } from "@/lib/client";
import { cn, formatDate } from "@/lib/format";
import {
  isAttending,
  money,
  type Registration,
  type RegistrationInfo,
} from "@/lib/registrations";

type Me = {
  full_name: string;
  email: string;
  phone: string;
  affiliation: string;
  country: string;
};

export function RegisterForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [info, setInfo] = useState<RegistrationInfo | null>(null);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState<number | null>(null);
  const [form, setForm] = useState<RegForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [i, m] = await Promise.all([
        api<RegistrationInfo>("GET", `/conferences/${slug}/registration/`),
        api<Me>("GET", "/me/"),
      ]);
      if (!i.ok)
        return setLoadError(
          i.status === 404 ? "This conference was not found." : i.error,
        );
      setInfo(i.data);
      if (i.data.fees.length === 1) setCategory(i.data.fees[0].id);
      if (m.ok) {
        setMe(m.data);
        setForm((f) => ({
          ...f,
          phone: m.data.phone || "",
          affiliation: m.data.affiliation || "",
          country: m.data.country || "",
          // The registrant is usually the first author and the presenter.
          authorList: [
            {
              name: m.data.full_name || "",
              affiliation: m.data.affiliation || "",
              email: m.data.email || "",
              phone: m.data.phone || "",
              presenter: true,
              attending: true,
              uid: "a0",
            },
          ],
        }));
      } else setMe(null);
    })();
  }, [slug]);

  if (loadError) {
    return (
      <Container className="py-16">
        <Alert tone="error">{loadError}</Alert>
      </Container>
    );
  }
  if (!info || me === undefined) return <FormPageSkeleton />;

  const fee = info.fees.find((f) => f.id === category);
  const presents = !!fee?.presentsPaper;
  const blockedByDeadline = presents && info.abstractClosed;
  const attending = presents
    ? form.authorList.filter((a) => a.name.trim() && isAttending(a))
    : [];
  const people = Math.max(1, attending.length);
  const total = fee ? money(Number(fee.amount) * people, fee.currency) : "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!category) return setError("Choose a registration category.");
    setBusy(true);
    setError("");
    setErrors({});
    const r = await api<Registration>(
      "POST",
      `/conferences/${slug}/register/`,
      { category, ...form },
    );
    setBusy(false);
    if (r.ok) return router.push(`/dashboard/registrations/${r.data.id}?new=1`);
    setErrors(r.fields);
    setError(r.error);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const next = `/conferences/${slug}/register`;

  return (
    <>
      <div className="border-b border-slate-200 bg-slate-50">
        <Container className="py-10">
          <Link
            href={`/conferences/${slug}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden /> {info.short}
          </Link>
          <h1 className="mt-4 font-serif text-3xl font-semibold text-slate-900 sm:text-4xl">
            Registration
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            {info.name} · {info.dates}
          </p>
        </Container>
      </div>

      <Container className="py-10">
        {info.note && (
          <div className="mb-8 rounded-lg bg-brand-50/60 p-4 text-sm whitespace-pre-line text-slate-700 ring-1 ring-brand-100">
            {info.note}
          </div>
        )}

        {info.mine ? (
          <Alert tone="info">
            You have already registered.{" "}
            <Link
              href={`/dashboard/registrations/${info.mine}`}
              className="font-medium underline"
            >
              See your registration
            </Link>
            .
          </Alert>
        ) : !info.open ? (
          <Alert tone="info">
            Registration for this conference is not open.
          </Alert>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-10">
            {error && <Alert tone="error">{error}</Alert>}

            <fieldset>
              <legend className="text-lg font-semibold text-slate-900">
                Registration category
              </legend>
              <p className="mt-1 text-sm text-slate-600">
                Presenters submit an abstract first; you pay once it is
                accepted. The fee is per person: for a paper, it is charged for
                the presenter and each co-author who attends.
                {info.abstractDeadline &&
                  ` Abstracts close on ${formatDate(info.abstractDeadline)}.`}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {info.fees.map((f) => (
                  <label
                    key={f.id}
                    className={cn(
                      "relative flex cursor-pointer flex-col rounded-lg p-4 ring-1 transition-colors",
                      category === f.id
                        ? "bg-brand-50/70 ring-2 ring-brand-600"
                        : "ring-slate-200 hover:bg-slate-50",
                    )}
                  >
                    <input
                      type="radio"
                      name="category"
                      className="sr-only"
                      checked={category === f.id}
                      onChange={() => setCategory(f.id)}
                    />
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-medium text-slate-900">
                        {f.name}
                      </span>
                      {category === f.id && (
                        <Check
                          className="size-5 shrink-0 text-brand-700"
                          aria-hidden
                        />
                      )}
                    </span>
                    {f.description && (
                      <span className="mt-1 text-sm text-slate-600">
                        {f.description}
                      </span>
                    )}
                    <span className="mt-3 flex items-end justify-between gap-2">
                      <span className="text-xl font-semibold text-slate-900">
                        {f.price}
                        {f.perPerson && Number(f.amount) > 0 && (
                          <span className="block text-xs font-normal text-slate-500">
                            per person
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-slate-500">
                        {f.presentsPaper ? "Presenter · abstract" : "Attendee"}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {info.fees.length === 0 && (
                <p className="mt-4 text-sm text-slate-500">
                  Fees will be announced soon.
                </p>
              )}
            </fieldset>

            {!me ? (
              <div className="rounded-xl border border-slate-200 p-6 text-center">
                <p className="font-medium text-slate-900">Log in to register</p>
                <p className="mt-1 text-sm text-slate-600">
                  You follow your abstract, payment and paper from your
                  dashboard.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <ButtonLink href={`/login?next=${encodeURIComponent(next)}`}>
                    <LogIn className="size-4" aria-hidden /> Log in
                  </ButtonLink>
                  <ButtonLink href="/register" variant="secondary">
                    Create an account
                  </ButtonLink>
                </div>
              </div>
            ) : blockedByDeadline ? (
              <Alert tone="info">The deadline for abstracts has passed.</Alert>
            ) : (
              fee && (
                <>
                  <RegFields
                    value={form}
                    onChange={setForm}
                    errors={errors}
                    presents={presents}
                    topics={info.topics}
                    abstractWords={info.abstractWords}
                    priceEach={fee.price}
                  />
                  {presents && (
                    <section
                      aria-label="Who is attending and the fee"
                      className="rounded-xl border border-slate-200 bg-slate-50 p-5"
                    >
                      <h2 className="font-semibold text-slate-900">
                        Attending the conference
                      </h2>
                      <ul className="mt-2 space-y-1 text-sm text-slate-700">
                        {attending.map((a) => (
                          <li key={a.uid} className="flex items-center gap-2">
                            <Check
                              className="size-4 text-emerald-600"
                              aria-hidden
                            />
                            {a.name}
                            {a.presenter && (
                              <span className="text-xs text-slate-500">
                                (presenter)
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-sm text-slate-700">
                        Registration fee:{" "}
                        <strong className="text-slate-900">
                          {people} {people === 1 ? "person" : "people"} ×{" "}
                          {fee.price} = {total}
                        </strong>
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        You pay this after your abstract is accepted. Change who
                        attends with the <em>Attending</em> ticks above; you can
                        also change it later, until you pay.
                      </p>
                    </section>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
                    <p className="text-sm text-slate-600">
                      {presents
                        ? "The committee reviews your abstract and emails you the decision."
                        : `Next you pay ${fee.price} and upload your receipt.`}
                    </p>
                    <Button type="submit" disabled={busy}>
                      {busy
                        ? "Sending…"
                        : presents
                          ? "Submit abstract"
                          : "Register"}
                      <ArrowRight className="size-4" aria-hidden />
                    </Button>
                  </div>
                </>
              )
            )}
          </form>
        )}
      </Container>
    </>
  );
}
