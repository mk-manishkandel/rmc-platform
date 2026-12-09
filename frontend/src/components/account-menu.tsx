"use client";

import Link from "next/link";
import {
  Globe,
  LayoutDashboard,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { auth, type AuthUser } from "@/lib/auth";

type Me = { full_name: string; email: string; is_staff: boolean };

/** allauth's display is "Full Name <email>"; keep only the name. */
function nameOf(user: AuthUser, me: Me | null) {
  const name =
    me?.full_name || user.display.replace(/\s*<[^>]*>\s*$/, "").trim();
  return name || user.email.split("@")[0];
}

function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  const letters =
    parts.length > 1
      ? parts[0][0] + parts[parts.length - 1][0]
      : name.slice(0, 2);
  return letters.toUpperCase();
}

export function AccountMenu() {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    auth.session().then((r) => {
      setUser(r.ok ? r.user : null);
      if (r.ok) {
        fetch("/api/v1/me/", { credentials: "same-origin" })
          .then((res) => (res.ok ? res.json() : null))
          .then(setMe)
          .catch(() => {});
      }
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (user === undefined) return <div className="size-9" aria-hidden />;

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href="/login"
          className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Log in
        </Link>
        <Link
          href="/register"
          className="hidden whitespace-nowrap rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 sm:inline-flex"
        >
          Register
        </Link>
      </div>
    );
  }

  const name = nameOf(user, me);
  const item =
    "flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        className="flex size-9 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white ring-offset-2 hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        {initials(name)}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-medium text-slate-900">
              {name}
            </p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <Link
            href="/dashboard"
            role="menuitem"
            className={item}
            onClick={() => setOpen(false)}
          >
            <LayoutDashboard className="size-4 text-slate-400" aria-hidden />{" "}
            Dashboard
          </Link>
          <Link
            href="/home"
            role="menuitem"
            className={item}
            onClick={() => setOpen(false)}
          >
            <Globe className="size-4 text-slate-400" aria-hidden /> Website home
          </Link>
          <Link
            href="/account"
            role="menuitem"
            className={item}
            onClick={() => setOpen(false)}
          >
            <UserRound className="size-4 text-slate-400" aria-hidden /> Your
            profile
          </Link>
          {me?.is_staff && (
            // Django admin is served by the API, not the Next.js app: use a plain link.
            <a href="/admin/" role="menuitem" className={item}>
              <Settings className="size-4 text-slate-400" aria-hidden /> Admin
              panel
            </a>
          )}
          <div className="my-1 border-t border-slate-100" />
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={async () => {
              await auth.logout();
              // Full reload on purpose: refreshes the session shown in the header.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/";
            }}
          >
            <LogOut className="size-4 text-slate-400" aria-hidden /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
