import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = { title: "Cookie Policy" };

export default function CookiesPage() {
  return (
    <StaticPage title="Cookie Policy">
      <p>This site uses only essential cookies:</p>
      <ul>
        <li><strong>sessionid</strong>: keeps you logged in.</li>
        <li><strong>csrftoken</strong>: protects forms against cross-site request forgery.</li>
      </ul>
      <p>We do not use advertising or tracking cookies, so no cookie banner is needed.</p>
    </StaticPage>
  );
}
