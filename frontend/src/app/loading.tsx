import { GridPageSkeleton } from "@/components/skeleton";

// Any page without a closer match: a header band and cards.
export default function Loading() {
  return <GridPageSkeleton cover />;
}
