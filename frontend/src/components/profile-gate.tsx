"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/**
 * Sends signed-in users whose profile is incomplete (e.g. right after "Sign in with
 * Google") to the profile setup page first. The API enforces the same rule on submit.
 */
export function ProfileGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    fetch("/api/v1/me/", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((me: { profile_complete?: boolean } | null) => {
        if (me && !me.profile_complete) {
          router.replace(`/account?setup=1&next=${encodeURIComponent(path)}`);
        } else setOk(true); // complete, or signed out (the page itself asks to log in)
      })
      .catch(() => setOk(true));
  }, [router, path]);

  return ok ? children : null;
}
