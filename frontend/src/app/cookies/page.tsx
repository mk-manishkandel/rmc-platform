import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "The cookies rmc.bic.edu.np uses. Essential cookies only; no tracking.",
};

const COOKIES = [
  ["sessionid", "Keeps you signed in.", "2 weeks, or until you sign out"],
  ["csrftoken", "Protects forms against cross-site request forgery.", "1 year"],
  [
    "messages",
    "Shows confirmation messages in the editors’ admin area.",
    "Until read",
  ],
  [
    "__cf_bm",
    "May be set by Cloudflare, which protects the site, to tell people from automated bots.",
    "30 minutes",
  ],
];

export default function CookiesPage() {
  return (
    <StaticPage title="Cookie Policy" updated="6 December 2026">
      <p>
        Cookies are small files a website stores in your browser. This site uses
        only cookies that are needed for it to work. We do not use analytics,
        advertising or tracking cookies, and we do not share cookie data with
        anyone for marketing. That is why there is no cookie banner.
      </p>

      <h2>Cookies we use</h2>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Cookie</th>
              <th className="px-4 py-3 font-medium">Purpose</th>
              <th className="px-4 py-3 font-medium">Kept for</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {COOKIES.map(([name, purpose, kept]) => (
              <tr key={name}>
                <td className="px-4 py-3 font-mono text-xs text-slate-900">
                  {name}
                </td>
                <td className="px-4 py-3 text-slate-600">{purpose}</td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                  {kept}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        If you sign in with Google or ORCID, those services set their own
        cookies on their own sites, under their own policies.
      </p>

      <h2>Turning cookies off</h2>
      <p>
        You can block or delete cookies in your browser settings. You can still
        read published articles, but you will not be able to sign in or submit a
        paper without the essential cookies.
      </p>
    </StaticPage>
  );
}
