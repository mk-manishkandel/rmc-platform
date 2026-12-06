import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = { title: "Accessibility" };

export default function AccessibilityPage() {
  return (
    <StaticPage title="Accessibility Statement">
      <p>
        We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 level AA: the site works
        with a keyboard and screen readers, uses sufficient colour contrast, and adapts to phones.
      </p>
      <p>If something does not work for you, please contact the Research Management Cell and we will help.</p>
    </StaticPage>
  );
}
