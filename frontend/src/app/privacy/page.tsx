import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <StaticPage title="Privacy Policy" draft>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: name, email, affiliation, country and, if you link it, your ORCID iD.</li>
        <li>Submissions, reviews and messages you create on the platform.</li>
        <li>Basic technical logs needed to keep the service secure.</li>
      </ul>
      <h2>How we use it</h2>
      <p>
        Only to run the journal: handling submissions and peer review, publishing articles, and
        contacting you about your work. We do not sell personal data or use it for advertising.
      </p>
      <h2>Who can see it</h2>
      <p>
        Editors handling your work. In blind review, reviewers do not see author identities and
        authors do not see reviewer identities. Published articles show author names and
        affiliations, as is standard for scholarly publishing.
      </p>
      <h2>Where it is stored</h2>
      <p>On servers operated by Boston International College in Nepal. Traffic passes through Cloudflare.</p>
      <h2>Your rights</h2>
      <p>You can ask to see, correct, export or delete your personal data by contacting the Research Management Cell.</p>
    </StaticPage>
  );
}
