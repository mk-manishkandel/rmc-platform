"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CiteBox({ apa, bibtex }: { apa: string; bibtex: string }) {
  const [tab, setTab] = useState<"apa" | "bibtex">("apa");
  const [copied, setCopied] = useState(false);
  const text = tab === "apa" ? apa : bibtex;
  return (
    <section className="rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">How to cite</h2>
        <div role="tablist" className="flex gap-1 text-xs">
          {(["apa", "bibtex"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded px-2 py-1 font-medium ${tab === t ? "bg-brand-700 text-white" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {t === "apa" ? "APA" : "BibTeX"}
            </button>
          ))}
        </div>
      </div>
      <pre className="mt-3 max-h-56 overflow-auto rounded-md bg-slate-50 p-3 text-xs whitespace-pre-wrap text-slate-700">
        {text}
      </pre>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copied" : "Copy citation"}
      </button>
    </section>
  );
}
