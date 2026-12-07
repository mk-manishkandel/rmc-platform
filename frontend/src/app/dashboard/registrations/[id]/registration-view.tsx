"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  FileText,
  Pencil,
  Upload,
} from "lucide-react";
import {
  withUids,
  EMPTY_FORM,
  RegFields,
  type RegForm,
} from "@/components/registration/fields";
import { Alert, Button, ButtonLink, Container, Field } from "@/components/ui";
import { api, goToLogin } from "@/lib/client";
import { photoUrl } from "@/lib/conferences";
import { countryName } from "@/lib/countries";
import { cn, formatDate } from "@/lib/format";
import {
  isAttending,
  money,
  REG_TONE,
  type Registration,
} from "@/lib/registrations";

function Card({
  title,
  children,
  tone,
}: {
  title: string;
  children: ReactNode;
  tone?: "action";
}) {
  return (
    <section
      className={cn(
        "rounded-xl border p-5 sm:p-6",
        tone === "action"
          ? "border-amber-200 bg-amber-50/40"
          : "border-slate-200",
      )}
    >
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CalendarLink({
  href,
  external,
  children,
}: {
  href: string;
  external?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      {...(external
        ? { target: "_blank", rel: "noopener noreferrer" }
        : { download: true })}
      className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
    >
      <CalendarPlus className="size-4" aria-hidden />
      {children}
    </a>
  );
}

function Steps({ reg }: { reg: Registration }) {
  const order = reg.presentsPaper
    ? ["Abstract sent", "Review", "Payment", "Confirmed"]
    : ["Registered", "Payment", "Confirmed"];
  const at: Record<string, number> = reg.presentsPaper
    ? {
        review: 1,
        revision: 1,
        rejected: 1,
        payment_due: 2,
        payment_review: 2,
        confirmed: 4,
        withdrawn: 0,
      }
    : { payment_due: 1, payment_review: 1, confirmed: 3, withdrawn: 0 };
  const done = at[reg.status] ?? 0;
  if (reg.status === "withdrawn" || reg.status === "rejected") return null;
  return (
    <ol className="mt-6 flex flex-wrap gap-x-2 gap-y-2 text-sm">
      {order.map((label, i) => (
        <li key={label} className="flex items-center gap-2">
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
              i < done
                ? "bg-emerald-600 text-white"
                : i === done
                  ? "bg-brand-700 text-white"
                  : "bg-slate-200 text-slate-500",
            )}
          >
            {i < done ? <Check className="size-3.5" aria-hidden /> : i + 1}
          </span>
          <span className={cn(i <= done ? "text-slate-900" : "text-slate-500")}>
            {label}
          </span>
          {i < order.length - 1 && (
            <span className="mx-1 h-px w-6 bg-slate-300" aria-hidden />
          )}
        </li>
      ))}
    </ol>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  if (!v) return null;
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[10rem_1fr]">
      <dt className="text-sm text-slate-500">{k}</dt>
      <dd className="text-sm text-slate-900">{v}</dd>
    </div>
  );
}

function PaymentForm({
  reg,
  onDone,
}: {
  reg: Registration;
  onDone: (r: Registration) => void;
}) {
  const [method, setMethod] = useState(reg.methods[0]?.id);
  const [txn, setTxn] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const m = reg.methods.find((x) => x.id === method);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = new FormData();
    body.set("method", String(method ?? ""));
    body.set("transaction_id", txn);
    if (file) body.set("file", file);
    setBusy(true);
    const r = await api<Registration>(
      "POST",
      `/registrations/${reg.id}/payment/`,
      body,
    );
    setBusy(false);
    if (r.ok) return onDone(r.data);
    setErrors(r.fields);
    setError(r.error);
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-sm text-slate-700">
        Pay <strong className="text-slate-900">{reg.priceDetail}</strong> using
        the QR below, then upload the receipt or a screenshot. Write{" "}
        <strong>{reg.reference}</strong> in the remarks if you can.
      </p>
      {reg.methods.length > 1 && (
        <div
          className="flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Payment method"
        >
          {reg.methods.map((x) => (
            <button
              type="button"
              key={x.id}
              role="radio"
              aria-checked={x.id === method}
              onClick={() => setMethod(x.id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm ring-1",
                x.id === method
                  ? "bg-brand-700 text-white ring-brand-700"
                  : "bg-white ring-slate-300 hover:bg-slate-50",
              )}
            >
              {x.name}
            </button>
          ))}
        </div>
      )}
      {m && (
        <div className="flex flex-col gap-5 rounded-lg bg-white p-4 ring-1 ring-slate-200 sm:flex-row">
          {m.qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl(m.qr)}
              alt={`${m.name} QR code`}
              className="size-56 shrink-0 self-center rounded-md object-contain ring-1 ring-slate-100"
            />
          )}
          <div className="min-w-0 text-sm">
            <p className="font-medium text-slate-900">{m.name}</p>
            {m.details.length > 0 && (
              <ul className="mt-2 space-y-1 text-slate-700">
                {m.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
            {m.instructions && (
              <p className="mt-3 whitespace-pre-line text-slate-600">
                {m.instructions}
              </p>
            )}
          </div>
        </div>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Transaction ID"
          name="transaction_id"
          required
          value={txn}
          onChange={(e) => setTxn(e.target.value)}
          error={errors.transaction_id?.[0]}
          hint="From your payment app's receipt"
        />
        <div>
          <label
            htmlFor="receipt"
            className="block text-sm font-medium text-slate-700"
          >
            Receipt <span className="text-red-600">*</span>
          </label>
          <input
            id="receipt"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-slate-200"
          />
          <p
            className={cn(
              "mt-1 text-xs",
              errors.file ? "text-red-600" : "text-slate-500",
            )}
          >
            {errors.file?.[0] ?? "Screenshot or PDF, up to 10 MB"}
          </p>
        </div>
      </div>
      <Button type="submit" disabled={busy}>
        <Upload className="size-4" aria-hidden />{" "}
        {busy ? "Sending…" : "Send payment details"}
      </Button>
    </form>
  );
}

/** Tick which co-authors come; the fee (per person) follows. Until payment is sent. */
function AttendanceForm({
  reg,
  onDone,
}: {
  reg: Registration;
  onDone: (r: Registration) => void;
}) {
  const [ticks, setTicks] = useState(reg.authorList.map(isAttending));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const people = ticks.filter(Boolean).length;
  const total = money(Number(reg.feeEach) * people, reg.currency);
  const changed = ticks.some((t, i) => t !== isAttending(reg.authorList[i]));

  async function save() {
    setBusy(true);
    setError("");
    const r = await api<Registration>(
      "POST",
      `/registrations/${reg.id}/attendance/`,
      { attending: ticks },
    );
    setBusy(false);
    if (r.ok) onDone(r.data);
    else setError(r.error);
  }

  return (
    <div className="text-sm">
      <p className="text-slate-600">
        The fee is per person: {reg.priceEach} for the presenter and for each
        co-author who attends. You can change this until you send your payment.
      </p>
      <ul className="mt-3 space-y-2">
        {reg.authorList.map((a, i) => (
          <li key={i}>
            <label
              className={cn(
                "inline-flex items-center gap-2",
                a.presenter ? "cursor-not-allowed" : "cursor-pointer",
              )}
            >
              <input
                type="checkbox"
                checked={ticks[i]}
                disabled={a.presenter}
                onChange={(e) =>
                  setTicks(
                    ticks.map((t, j) => (j === i ? e.target.checked : t)),
                  )
                }
                className="accent-brand-700"
              />
              <span className="font-medium text-slate-900">{a.name}</span>
              {a.presenter && (
                <span className="text-xs text-slate-500">
                  (presenter, always attends)
                </span>
              )}
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-slate-700">
        Registration fee:{" "}
        <strong className="text-slate-900">
          {people} {people === 1 ? "person" : "people"} × {reg.priceEach} ={" "}
          {total}
        </strong>
      </p>
      {error && (
        <p className="mt-2 text-red-600" role="alert">
          {error}
        </p>
      )}
      {changed && (
        <Button className="mt-3" onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save attendance"}
        </Button>
      )}
    </div>
  );
}

function PaperUpload({
  reg,
  onDone,
}: {
  reg: Registration;
  onDone: (r: Registration) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const body = new FormData();
    body.set("file", file);
    setBusy(true);
    setError("");
    const r = await api<Registration>(
      "POST",
      `/registrations/${reg.id}/paper/`,
      body,
    );
    setBusy(false);
    if (r.ok) onDone(r.data);
    else setError(r.error);
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="text-slate-600">
        Optional. Upload your full paper (PDF or Word) if you would like to
        share it.
      </p>
      {reg.fullPaper.name && (
        <a
          href={reg.fullPaper.url}
          className="inline-flex items-center gap-2 font-medium text-brand-700 hover:underline"
        >
          <FileText className="size-4" aria-hidden /> {reg.fullPaper.name}
        </a>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-white px-4 py-2 font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
        <Upload className="size-4" aria-hidden />
        {busy
          ? "Uploading…"
          : reg.fullPaper.name
            ? "Replace file"
            : "Upload full paper"}
        <input
          type="file"
          className="sr-only"
          accept=".pdf,.doc,.docx"
          disabled={busy}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
      </label>
    </div>
  );
}

export function RegistrationView({ id }: { id: string }) {
  const params = useSearchParams();
  const [reg, setReg] = useState<Registration | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<RegForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [flash, setFlash] = useState(
    params.get("new") ? "Thank you! Your registration has been received." : "",
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await api<Registration>("GET", `/registrations/${id}/`);
      if (!r.ok && (r.status === 401 || r.status === 403)) return goToLogin();
      if (r.ok) setReg(r.data);
      else setError(r.status === 404 ? "Registration not found." : r.error);
    })();
  }, [id]);

  if (error) {
    return (
      <Container className="py-16">
        <Alert tone="error">{error}</Alert>
      </Container>
    );
  }
  if (!reg)
    return <Container className="py-16 text-slate-500">Loading…</Container>;

  const update = (r: Registration, msg: string) => {
    setReg(r);
    setFlash(msg);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  function startEdit() {
    if (!reg) return;
    const {
      phone,
      affiliation,
      designation,
      country,
      mode,
      track,
      title,
      authorList,
      keywords,
      abstract,
    } = reg;
    setForm({
      phone,
      affiliation,
      designation,
      country,
      mode,
      track,
      title,
      authorList: authorList.length
        ? withUids(authorList)
        : [
            {
              name: "",
              affiliation: "",
              email: "",
              phone: "",
              presenter: true,
              attending: true,
            },
          ],
      keywords,
      abstract,
    });
    setErrors({});
    setEditing(true);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api<Registration>("PATCH", `/registrations/${id}/`, form);
    setBusy(false);
    if (!r.ok)
      return setErrors(
        Object.keys(r.fields).length ? r.fields : { abstract: [r.error] },
      );
    setEditing(false);
    update(
      r.data,
      reg?.status === "revision"
        ? "Your changes were sent back to the committee."
        : "Saved.",
    );
  }

  async function withdraw() {
    if (!confirm("Withdraw your registration? You cannot undo this yourself."))
      return;
    const r = await api<Registration>(
      "POST",
      `/registrations/${id}/withdraw/`,
      {},
    );
    if (r.ok) update(r.data, "Your registration has been withdrawn.");
  }

  return (
    <Container className="py-10">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Dashboard
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-700">
            {reg.conference.short} · {reg.reference}
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-slate-900 sm:text-3xl">
            {reg.title || reg.category.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{reg.conference.dates}</p>
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-sm font-medium",
            REG_TONE[reg.status],
          )}
        >
          {reg.statusLabel}
        </span>
      </div>
      <Steps reg={reg} />

      <div className="mt-8 space-y-6">
        {flash && <Alert tone="success">{flash}</Alert>}

        {reg.note && (
          <Card title="Message from the committee">
            <p className="text-sm whitespace-pre-line text-slate-700">
              {reg.note}
            </p>
          </Card>
        )}

        {reg.status === "review" && (
          <Alert tone="info">
            Your abstract is under review. We will email you when there is a
            decision.
          </Alert>
        )}
        {reg.status === "withdrawn" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-700 ring-1 ring-slate-200">
            <span>
              You withdrew this registration. You can register again while
              registration is open.
            </span>
            <ButtonLink href={`/conferences/${reg.conference.slug}/register`}>
              Register again
            </ButtonLink>
          </div>
        )}
        {reg.status === "rejected" && (
          <Alert tone="info">
            We are sorry: your abstract was not accepted this time.
          </Alert>
        )}
        {reg.status === "confirmed" && (
          <Alert tone="success">
            Your registration is confirmed
            {reg.paperId && ` (paper ${reg.paperId})`}. See you at{" "}
            {reg.conference.short}!
          </Alert>
        )}

        {reg.calendar && (
          <Card title="Add to your calendar">
            <p className="text-sm text-slate-600">
              {reg.conference.short} · {reg.conference.dates}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <CalendarLink href={reg.calendar.google} external>
                Google Calendar
              </CalendarLink>
              <CalendarLink href={reg.calendar.outlook} external>
                Outlook
              </CalendarLink>
              <CalendarLink href={reg.calendar.ics}>
                Apple Calendar / other (.ics)
              </CalendarLink>
            </div>
          </Card>
        )}

        {reg.canChangeAttendance && !editing && (
          <Card title="Who is attending">
            <AttendanceForm
              reg={reg}
              onDone={(r) => update(r, "Attendance saved.")}
            />
          </Card>
        )}

        {reg.canPay && (
          <Card title="Pay the registration fee" tone="action">
            <PaymentForm
              reg={reg}
              onDone={(r) =>
                update(
                  r,
                  "Thank you! We will verify your payment and email you.",
                )
              }
            />
          </Card>
        )}
        {reg.status === "payment_due" && !reg.canPay && (
          <Alert tone="info">
            Payment details will be shared with you soon.
          </Alert>
        )}
        {reg.status === "payment_review" && (
          <Card title="Payment">
            <p className="text-sm text-slate-700">
              We received your payment details on{" "}
              {formatDate(reg.payment.paidAt)} and are verifying them.
            </p>
          </Card>
        )}

        {reg.canUploadPaper && (
          <Card title="Full paper">
            <PaperUpload
              reg={reg}
              onDone={(r) => update(r, "Your full paper was uploaded.")}
            />
          </Card>
        )}

        <Card
          title={
            reg.presentsPaper ? "Your details and abstract" : "Your details"
          }
        >
          {editing ? (
            <form onSubmit={save} noValidate className="space-y-6">
              <RegFields
                value={form}
                onChange={setForm}
                errors={errors}
                presents={reg.presentsPaper}
                topics={reg.conference.topics}
                abstractWords={reg.conference.abstractWords}
                priceEach={reg.priceEach}
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>
                  {busy
                    ? "Saving…"
                    : reg.status === "revision"
                      ? "Send revised abstract"
                      : "Save changes"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <>
              <dl className="divide-y divide-slate-100">
                <Row
                  k="Category"
                  v={`${reg.category.name} · ${reg.priceDetail}`}
                />
                <Row
                  k="Mode"
                  v={reg.mode === "online" ? "Online" : "In person"}
                />
                <Row
                  k="Affiliation"
                  v={[reg.designation, reg.affiliation]
                    .filter(Boolean)
                    .join(", ")}
                />
                <Row k="Country" v={countryName(reg.country)} />
                <Row k="Phone" v={reg.phone} />
                <Row k="Track" v={reg.track} />
                <Row
                  k="Authors"
                  v={
                    reg.authorList.length > 0 && (
                      <ol className="space-y-1.5">
                        {reg.authorList.map((a, i) => (
                          <li key={i}>
                            <span className="font-medium">{a.name}</span>
                            {a.presenter && (
                              <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800">
                                Presenter
                              </span>
                            )}
                            {!a.presenter && (
                              <span
                                className={cn(
                                  "ml-2 rounded-full px-2 py-0.5 text-xs font-medium",
                                  isAttending(a)
                                    ? "bg-emerald-50 text-emerald-800"
                                    : "bg-slate-100 text-slate-600",
                                )}
                              >
                                {isAttending(a)
                                  ? "Attending"
                                  : "Proceedings only"}
                              </span>
                            )}
                            <span className="block text-slate-600">
                              {[a.affiliation, a.email, a.phone]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )
                  }
                />
                <Row k="Keywords" v={reg.keywords} />
                <Row
                  k="Payment"
                  v={
                    reg.payment.method &&
                    `${reg.payment.method} · ${reg.payment.transactionId}`
                  }
                />
                <Row
                  k="Receipt"
                  v={
                    reg.payment.receiptUrl && (
                      <a
                        href={reg.payment.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand-700 hover:underline"
                      >
                        {reg.payment.receipt}
                      </a>
                    )
                  }
                />
              </dl>
              {reg.abstract && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <h3 className="text-sm text-slate-500">Abstract</h3>
                  <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-800">
                    {reg.abstract}
                  </p>
                </div>
              )}
              {reg.canEdit && (
                <Button
                  variant="secondary"
                  className="mt-5"
                  onClick={startEdit}
                >
                  <Pencil className="size-4" aria-hidden />{" "}
                  {reg.status === "revision" ? "Revise abstract" : "Edit"}
                </Button>
              )}
            </>
          )}
        </Card>

        {reg.canWithdraw && (
          <div className="text-right">
            <button
              type="button"
              onClick={withdraw}
              className="text-sm text-slate-500 hover:text-red-600 hover:underline"
            >
              Withdraw registration
            </button>
          </div>
        )}
      </div>
    </Container>
  );
}
