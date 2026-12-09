"use client";

import { usePathname } from "next/navigation";
import {
  ArticlePageSkeleton,
  DashboardSkeleton,
  FormPageSkeleton,
} from "@/components/skeleton";

/** Shown while the login check runs, shaped like the page being opened. */
export function DashboardFallback() {
  const path = usePathname();
  if (
    /\/(new|orcid|edit)$/.test(path) ||
    /^\/dashboard\/publications\/\d+$/.test(path)
  )
    return <FormPageSkeleton />;
  if (/^\/dashboard\/(submissions|registrations)\/[^/]+$/.test(path))
    return <ArticlePageSkeleton />;
  return <DashboardSkeleton />;
}
