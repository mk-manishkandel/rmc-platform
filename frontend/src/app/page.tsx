import { redirect } from "next/navigation";
import { HomePage } from "@/components/home-page";
import { isSignedIn } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Signed-in people start at their dashboard; everyone else sees the public home page. */
export default async function Page() {
  if (await isSignedIn()) redirect("/dashboard");
  return <HomePage />;
}
