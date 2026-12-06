import type { Metadata } from "next";
import { FileViewer } from "./viewer";

export const metadata: Metadata = {
  title: "View file",
  robots: { index: false },
};

export default async function ViewFilePage({
  params,
}: {
  params: Promise<{ id: string; fileId: string }>;
}) {
  const { id, fileId } = await params;
  return <FileViewer submissionId={Number(id)} fileId={Number(fileId)} />;
}
