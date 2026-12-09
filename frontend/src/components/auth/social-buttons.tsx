"use client";

import { providerRedirect } from "@/lib/auth";

export function SocialButtons({
  next = "/dashboard",
  inline = false,
}: {
  next?: string;
  /** Side by side on wider cards. */
  inline?: boolean;
}) {
  return (
    <div>
      <div className={inline ? "grid gap-2 sm:grid-cols-2" : "space-y-2"}>
      <button
        type="button"
        onClick={() => providerRedirect("google", next)}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
        </svg>
        Continue with Google
      </button>
      <button
        type="button"
        onClick={() => providerRedirect("orcid", next)}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <span className="grid size-4 place-items-center rounded-full bg-[#A6CE39] text-[9px] font-bold text-white" aria-hidden>
          iD
        </span>
        Continue with ORCID
      </button>
      </div>
      <div className="relative mt-2 py-3 text-center text-xs text-slate-400">
        <span className="relative z-10 bg-white px-2">or with email</span>
        <span className="absolute inset-x-0 top-1/2 border-t border-slate-200" aria-hidden />
      </div>
    </div>
  );
}
