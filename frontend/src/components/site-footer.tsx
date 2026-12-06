import Link from "next/link";
import { Container } from "./ui";

const groups = [
  {
    title: "Journals",
    links: [
      { href: "/journals/bic-jom", label: "BIC Journal of Management" },
      { href: "/journals/bic-jom/archive", label: "Archive" },
      { href: "/journals/bic-jom/submit", label: "Submit a paper" },
    ],
  },
  {
    title: "Policies",
    links: [
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Use" },
      { href: "/cookies", label: "Cookie Policy" },
      { href: "/accessibility", label: "Accessibility" },
    ],
  },
  {
    title: "RMC",
    links: [
      { href: "/about", label: "About RMC" },
      { href: "/contact", label: "Contact" },
      { href: "https://bostoncollege.edu.np", label: "Boston International College" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-slate-50">
      <Container className="grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-semibold text-slate-900">Research Management Cell</p>
          <p className="mt-2 text-sm text-slate-600">
            Boston International College
            <br />
            Bharatpur-10, Hakim Chowk, Chitwan, Nepal
          </p>
        </div>
        {groups.map((g) => (
          <div key={g.title}>
            <p className="text-sm font-semibold text-slate-900">{g.title}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-slate-600 hover:text-brand-700">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-slate-200">
        <Container className="flex flex-col gap-2 py-4 text-xs text-slate-500 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Research Management Cell, Boston International College.</p>
          <p>Published articles are open access under CC BY 4.0 unless stated otherwise.</p>
        </Container>
      </div>
    </footer>
  );
}
