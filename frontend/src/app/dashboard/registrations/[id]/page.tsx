import type { Metadata } from "next";
import { RegistrationView } from "./registration-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Conference registration" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RegistrationView id={id} />;
}
