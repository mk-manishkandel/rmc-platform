import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false },
};

export default function AccountPage() {
  return (
    <Suspense>
      <ProfileForm />
    </Suspense>
  );
}
