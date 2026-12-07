import type { Metadata } from "next";
import Link from "next/link";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How the Research Management Cell of Boston International College collects, uses and protects personal data on rmc.bic.edu.np.",
};

const EMAIL = "research@bostoncollege.edu.np";
const a = "text-brand-700 hover:underline";

export default function PrivacyPage() {
  return (
    <StaticPage title="Privacy Policy" updated="7 December 2026">
      <p>
        This policy explains how the Research Management Cell (RMC) of Boston
        International College (&ldquo;BIC&rdquo;, &ldquo;we&rdquo;) handles
        personal data on rmc.bic.edu.np, the platform for the BIC Journal of
        Management and other RMC publications. We follow Nepal&apos;s Individual
        Privacy Act, 2075 (2018).
      </p>

      <h2>Who is responsible</h2>
      <p>
        Research Management Cell, Boston International College, PO Box 118,
        Bharatpur-10, Hakim Chowk, Chitwan, Nepal. Email{" "}
        <a href={`mailto:${EMAIL}`} className={a}>
          {EMAIL}
        </a>
        , telephone 056-597077.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your account:</strong> name, email address, phone number,
          password (stored only as a secure hash, never in readable form),
          affiliation, department and country. If you sign in with Google or
          ORCID, we receive your name, email address and, for ORCID, your ORCID
          iD. We never receive your Google or ORCID password.
        </li>
        <li>
          <strong>Your submissions:</strong> manuscripts and other files, title,
          abstract, keywords, statements and declarations, and the messages and
          decisions that follow.
        </li>
        <li>
          <strong>Co-authors:</strong> the names, email addresses, affiliations,
          countries and ORCID iDs you enter for your co-authors. Please make
          sure they agree to this.
        </li>
        <li>
          <strong>Messages to us:</strong> if you use the contact form, your
          name, email address, phone number if given, and your message, with the
          IP address it was sent from (to stop abuse). We use them only to
          answer you.
        </li>
        <li>
          <strong>Technical data:</strong> IP address, browser type and the
          pages requested, kept in server logs to keep the service running and
          secure.
        </li>
      </ul>
      <p>
        We do not use analytics, advertising or tracking tools. See the{" "}
        <Link href="/cookies" className={a}>
          Cookie Policy
        </Link>
        .
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>To run your account and let you sign in.</li>
        <li>
          To handle submissions: editorial checks, peer review, decisions,
          copyediting and publication.
        </li>
        <li>
          To contact you by email or phone about your submissions, and to tell
          co-authors that a paper listing them has been submitted.
        </li>
        <li>To protect the platform against misuse and fix problems.</li>
      </ul>
      <p>
        We do not sell personal data, and we do not use it for marketing or
        advertising.
      </p>

      <h2>Who can see it</h2>
      <ul>
        <li>
          <strong>Editors</strong> handling your paper, and the RMC staff who
          run the platform.
        </li>
        <li>
          <strong>Reviewers</strong> see the anonymized manuscript only. In
          double-blind review, reviewers do not see who the authors are and
          authors do not see who the reviewers are.
        </li>
        <li>
          <strong>Readers:</strong> when a paper is published, the authors&apos;
          names, affiliations, ORCID iDs where given, and any contact details
          printed in the paper are published with it, as is normal in scholarly
          publishing. Published articles appear on NepJOL with a DOI and are
          listed in scholarly indexes.
        </li>
      </ul>

      <h2>Services we use</h2>
      <ul>
        <li>
          <strong>Cloudflare</strong> protects the site and passes traffic to
          our servers.
        </li>
        <li>
          <strong>Google</strong> delivers our emails (Gmail), and provides
          &ldquo;Sign in with Google&rdquo; if you choose it.
        </li>
        <li>
          <strong>ORCID</strong> provides &ldquo;Sign in with ORCID&rdquo; if
          you choose it.
        </li>
        <li>
          <strong>NepJOL</strong> (Nepal Journals Online) hosts published
          articles.
        </li>
      </ul>
      <p>
        These services may process data outside Nepal. They only receive what
        they need for their part.
      </p>

      <h2>Where it is stored and how it is protected</h2>
      <p>
        The platform and its data are kept on servers operated by Boston
        International College in Nepal. Connections are encrypted (HTTPS),
        submission files can be opened only by their authors and editors, and
        backups are made every night.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your account: until you ask us to delete it.</li>
        <li>
          Submissions, including declined and withdrawn papers, and their review
          history: kept as the journal&apos;s editorial record, which publishers
          need to handle appeals and questions of research integrity.
        </li>
        <li>
          Published articles: permanently, as part of the scholarly record.
        </li>
        <li>Backups: about two weeks, after which they are overwritten.</li>
      </ul>

      <h2>Your rights</h2>
      <p>
        You can ask to see the personal data we hold about you, to correct it,
        to receive a copy, or to have it deleted. You can also object to how we
        use it. Write to{" "}
        <a href={`mailto:${EMAIL}`} className={a}>
          {EMAIL}
        </a>{" "}
        from the email address on your account; we will reply within 30 days. We
        may not be able to delete data that is part of a published article or
        that we must keep for the editorial record, but we will explain why.
      </p>
      <p>
        You can see and correct your name, phone number, institution and country
        yourself at any time under{" "}
        <Link href="/account" className={a}>
          Your profile
        </Link>
        .
      </p>

      <h2>Children</h2>
      <p>
        The platform is meant for researchers and students. It is not directed
        at children.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If we change this policy, we will update the date below. For important
        changes, we will also tell account holders by email.
      </p>
    </StaticPage>
  );
}
