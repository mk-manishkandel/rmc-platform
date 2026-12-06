import Link from "next/link";
import { Container } from "./ui";
import { AccountMenu } from "./account-menu";

const nav = [
  { href: "/journals", label: "Journals" },
  { href: "/journals/bic-jom/submit", label: "Submit a paper" },
  { href: "/about", label: "About RMC" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3" aria-label="RMC home">
          <span className="grid size-9 place-items-center rounded-md bg-brand-700 font-serif text-lg font-bold text-white">
            R
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-slate-900">
              Research Management Cell
            </span>
            <span className="block text-xs text-slate-500">Boston International College</span>
          </span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <AccountMenu />
      </Container>
    </header>
  );
}
