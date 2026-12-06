import type { Metadata } from "next";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <StaticPage title="Contact">
      <h2>Research Management Cell</h2>
      <p>
        Boston International College
        <br />
        PO Box 118, Bharatpur-10, Hakim Chowk, Chitwan, Nepal
        <br />
        Tel: 056-598892, 056-598992, 056-597077
      </p>
      <p>For questions about a submission, please include its reference code in your message.</p>
    </StaticPage>
  );
}
