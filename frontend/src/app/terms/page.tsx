import type { Metadata } from "next";
import Link from "next/link";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "The terms for using rmc.bic.edu.np, the publishing platform of the BIC Research Management Cell.",
};

const EMAIL = "research@bostoncollege.edu.np";
const a = "text-brand-700 hover:underline";

export default function TermsPage() {
  return (
    <StaticPage title="Terms of Use" updated="6 December 2026">
      <p>
        These terms apply to rmc.bic.edu.np, run by the Research Management Cell
        (RMC) of Boston International College. By creating an account or
        submitting a paper, you agree to them. Reading published articles does
        not need an account.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Give accurate details and keep them up to date.</li>
        <li>
          Keep your password private. You are responsible for what is done with
          your account.
        </li>
        <li>One person per account; do not share it.</li>
      </ul>

      <h2>Submitting a paper</h2>
      <p>When you submit, you confirm that:</p>
      <ul>
        <li>
          the paper is your original work, free of plagiarism, and has not been
          published or submitted elsewhere;
        </li>
        <li>
          all co-authors have seen it and agreed to its submission and to the
          author list;
        </li>
        <li>
          you have permission for any material by others (figures, tables, data)
          that it includes;
        </li>
        <li>
          the research was done ethically, and any conflicts of interest and
          funding are declared.
        </li>
      </ul>
      <p>
        Papers must follow the{" "}
        <Link href="/journals/bic-jom/submit" className={a}>
          submission guidelines
        </Link>
        . Papers may be checked for plagiarism. The editors may decline papers
        that do not fit the journal&apos;s scope or standards, and the Editorial
        Board has final authority on all decisions.
      </p>

      <h2>Copyright and licence</h2>
      <p>
        Authors keep the copyright in their work. Published articles are
        released under the Creative Commons Attribution 4.0 licence (CC BY 4.0),
        so anyone may read, share and reuse them with proper credit to the
        authors and the journal.
      </p>

      <h2>Peer review</h2>
      <ul>
        <li>
          Manuscripts under review are confidential. Reviewers must not share
          them, use them for their own work, or upload them to AI tools.
        </li>
        <li>
          Reviewers declare any conflict of interest and decline papers they
          cannot review fairly.
        </li>
        <li>
          Authors must not try to find out who their reviewers are or contact
          them about the paper.
        </li>
      </ul>

      <h2>Research integrity</h2>
      <p>
        If we find plagiarism, fabricated or falsified data, duplicate
        submission or other misconduct, we may reject or retract the paper, tell
        the authors&apos; institutions, and refuse further submissions. We
        follow the guidance of the Committee on Publication Ethics (COPE).
      </p>

      <h2>Using the platform</h2>
      <ul>
        <li>
          Do not try to reach data or files that are not yours, test the
          site&apos;s security without permission, or overload it.
        </li>
        <li>Do not upload harmful files, spam or unlawful content.</li>
        <li>
          We may suspend accounts that break these terms, and remove content
          that does.
        </li>
      </ul>

      <h2>Availability and liability</h2>
      <p>
        We work to keep the platform available and your data safe, but we cannot
        promise it will always be free of interruptions. Keep your own copy of
        every file you submit. To the extent the law allows, BIC is not liable
        for indirect losses from using the platform.
      </p>

      <h2>Changes and law</h2>
      <p>
        We may update these terms; the date below shows the latest version.
        These terms are governed by the laws of Nepal, and disputes go to the
        courts of Nepal.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms:{" "}
        <a href={`mailto:${EMAIL}`} className={a}>
          {EMAIL}
        </a>
        . See also the{" "}
        <Link href="/privacy" className={a}>
          Privacy Policy
        </Link>
        .
      </p>
    </StaticPage>
  );
}
