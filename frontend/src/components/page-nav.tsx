"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";

const GROUPS = [
  {
    label: "RMC",
    links: [
      { href: "/about", label: "About RMC" },
      { href: "/conferences", label: "Conferences" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    label: "Policies",
    links: [
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Use" },
      { href: "/cookies", label: "Cookie Policy" },
      { href: "/accessibility", label: "Accessibility" },
    ],
  },
];

/** Side menu for the about and policy pages (a scrolling row on small screens). */
export function PageNav() {
  const path = usePathname();
  return (
    <nav aria-label="Site information" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <div className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:block lg:space-y-6 lg:px-0">
        {GROUPS.map((g) => (
          <div key={g.label} className="contents lg:block">
            <p className="hidden px-3 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:block">
              {g.label}
            </p>
            <ul className="contents lg:mt-2 lg:block lg:space-y-0.5">
              {g.links.map((l) => (
                <li key={l.href} className="shrink-0">
                  <Link
                    href={l.href}
                    aria-current={path === l.href ? "page" : undefined}
                    className={cn(
                      "block whitespace-nowrap rounded-md px-3 py-1.5 text-sm",
                      path === l.href
                        ? "bg-brand-50 font-medium text-brand-800"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
