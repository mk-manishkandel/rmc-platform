import type { Metadata } from "next";
import { Suspense } from "react";
import { MyPublications } from "./my-publications";

export const metadata: Metadata = { title: "My publications" };

export default function Page() {
  return (
    <Suspense>
      <MyPublications />
    </Suspense>
  );
}
