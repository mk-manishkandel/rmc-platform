import type { Metadata } from "next";
import { HomePage } from "@/components/home-page";

export const dynamic = "force-dynamic";

// The public home page for signed-in people, whose "/" goes to their dashboard.
// Search engines are pointed at "/" so the page is not listed twice.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Page() {
  return <HomePage />;
}
