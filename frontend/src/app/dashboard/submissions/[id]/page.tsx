import type { Metadata } from "next";
import { SubmissionWorkspace } from "./workspace";

export const metadata: Metadata = {
  title: "Submission",
  robots: { index: false },
};

export default async function SubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SubmissionWorkspace id={Number(id)} />;
}
