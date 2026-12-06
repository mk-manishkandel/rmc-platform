import type { Metadata } from "next";
import Link from "next/link";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = { title: "About RMC" };

export default function AboutPage() {
  return (
    <StaticPage title="About the Research Management Cell" intro="Boston International College, Bharatpur, Chitwan">
      <p>
        The Research Management Cell (RMC) of Boston International College promotes research
        culture among faculty and students, publishes peer-reviewed research, and organises
        academic events.
      </p>
      <h2>What we do</h2>
      <ul>
        <li>
          Publish the <Link href="/journals/bic-jom" className="text-brand-700 hover:underline">BIC Journal of Management</Link>,
          an open-access, peer-reviewed journal indexed on NepJOL with DOIs for every article.
        </li>
        <li>Run calls for papers, including yearly special editions.</li>
        <li>Coordinate peer review with researchers in Nepal and abroad.</li>
        <li>Organise research conferences (coming to this platform).</li>
      </ul>
    </StaticPage>
  );
}
