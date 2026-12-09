import type { ReactNode } from "react";
import { ProfileGate } from "@/components/profile-gate";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <ProfileGate requireLogin>{children}</ProfileGate>;
}
