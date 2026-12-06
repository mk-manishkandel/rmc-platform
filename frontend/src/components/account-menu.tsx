"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { auth, type AuthUser } from "@/lib/auth";

export function AccountMenu() {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  useEffect(() => {
    auth.session().then((r) => setUser(r.ok ? r.user : null));
  }, []);

  if (user === undefined) return <div className="h-9 w-24" aria-hidden />;

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href="/login"
          className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Log in
        </Link>
        <Link
          href="/register"
          className="hidden rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 sm:inline-flex"
        >
          Register
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/dashboard"
        className="rounded-md bg-brand-50 px-3 py-2 text-sm font-medium text-brand-800 hover:bg-brand-100"
      >
        {user.display || "My dashboard"}
      </Link>
      <button
        type="button"
        onClick={async () => {
          await auth.logout();
          // Full reload on purpose: refreshes the session shown in the header.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = "/";
        }}
        className="rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
      >
        Log out
      </button>
    </div>
  );
}
