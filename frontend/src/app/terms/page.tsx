import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <StaticPage title="Terms of Use" draft>
      <ul>
        <li>Keep your account details accurate and your password private.</li>
        <li>Submit only original work that you have the right to submit, with the agreement of all co-authors.</li>
        <li>Reviewers keep manuscripts confidential and must not share them or upload them to AI tools.</li>
        <li>Do not misuse the platform or try to access data that belongs to others.</li>
      </ul>
      <p>These terms are governed by the laws of Nepal.</p>
    </StaticPage>
  );
}
