"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/format";

/** The main menu on small screens: a button that opens a panel under the header. */
export function MobileNav({
  items,
}: {
  items: { href: string; label: string }[];
}) {
  const path = usePathname();
  // The menu remembers the page it was opened on, so it closes by itself on navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (o: boolean) => setOpenOn(o ? path : null);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const active = (href: string) =>
    href === "/journals"
      ? path === "/journals" ||
        (path.startsWith("/journals/") && !path.endsWith("/submit"))
      : path === href || path.startsWith(`${href}/`);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        className="-mr-2 flex size-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
      >
        {open ? (
          <X className="size-6" aria-hidden />
        ) : (
          <Menu className="size-6" aria-hidden />
        )}
      </button>
      {open && (
        <>
          <div
            className="fixed inset-x-0 top-16 bottom-0 z-30 bg-slate-900/20"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <nav
            id="mobile-menu"
            aria-label="Main"
            className="absolute inset-x-0 top-16 z-40 border-b border-slate-200 bg-white shadow-lg"
          >
            <ul className="mx-auto max-w-6xl space-y-1 px-4 py-3">
              {items.map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active(n.href) ? "page" : undefined}
                    className={cn(
                      "block rounded-md px-3 py-3 text-base font-medium",
                      active(n.href)
                        ? "bg-brand-50 text-brand-800"
                        : "text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </div>
  );
}
