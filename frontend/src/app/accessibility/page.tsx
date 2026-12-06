import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "Accessibility statement for rmc.bic.edu.np.",
};

const EMAIL = "research@bostoncollege.edu.np";

export default function AccessibilityPage() {
  return (
    <StaticPage title="Accessibility Statement" updated="6 December 2026">
      <p>
        The Research Management Cell wants everyone to be able to read our
        research and submit their work, whatever device or assistive technology
        they use. We aim to meet the Web Content Accessibility Guidelines (WCAG)
        2.1 at level AA.
      </p>

      <h2>What we have done</h2>
      <ul>
        <li>
          The site can be used with a keyboard alone, with a visible focus.
        </li>
        <li>
          Pages use proper headings, labels and landmarks for screen readers.
        </li>
        <li>Text and controls have sufficient colour contrast.</li>
        <li>
          The site adapts to phones and tablets, and text can be enlarged to
          200% without loss of content.
        </li>
        <li>Form errors say what is wrong and how to fix it.</li>
      </ul>

      <h2>Known limitations</h2>
      <ul>
        <li>
          Some older article PDFs are hosted on NepJOL and may not be fully
          accessible. Tell us if you need an article in another format.
        </li>
        <li>
          The in-browser preview of submitted files shows PDFs as images of
          pages, so a screen reader cannot read them there. Use the Download
          button to open the file in your own reader.
        </li>
        <li>
          Old Word (.doc) and OpenDocument (.odt) files cannot be previewed in
          the browser and must be downloaded.
        </li>
      </ul>

      <h2>Tell us about a problem</h2>
      <p>
        If something does not work for you, or you need information in a
        different format, email{" "}
        <a href={`mailto:${EMAIL}`} className="text-brand-700 hover:underline">
          {EMAIL}
        </a>{" "}
        or call 056-597077. We will find another way to help you, for example by
        accepting your submission by email.
      </p>
    </StaticPage>
  );
}
