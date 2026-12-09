import type { ReactNode } from "react";
import { ProfileGate } from "@/components/profile-gate";
import { DashboardFallback } from "./fallback";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ProfileGate requireLogin fallback={<DashboardFallback />}>
      {children}
    </ProfileGate>
  );
}
