import { GridPageSkeleton } from "@/components/skeleton";

// A journal: its header, then the current issue and article cards.
export default function Loading() {
  return <GridPageSkeleton cover />;
}
