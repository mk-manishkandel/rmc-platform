"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { goToLogin } from "@/lib/client";

/**
 * With `requireLogin` (the dashboard), anyone signed out goes to the login page and back
 * here afterwards; without it the page shows its own sign-in prompt. Signed-in users whose profile is incomplete (e.g. right
 * after "Sign in with Google") go to the profile setup page first. The API enforces the
 * same rules on its own.
 */
export function ProfileGate({
  children,
  requireLogin = false,
}: {
  children: ReactNode;
  requireLogin?: boolean;
}) {
  const router = useRouter();
  const path = usePathname();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    fetch("/api/v1/me/", { credentials: "same-origin" })
      .then(async (r) => {
        if (requireLogin && (r.status === 401 || r.status === 403))
          return goToLogin();
        const me: { profile_complete?: boolean } | null = r.ok
          ? await r.json()
          : null;
        if (me && !me.profile_complete) {
          router.replace(`/account?setup=1&next=${encodeURIComponent(path)}`);
        } else setOk(true);
      })
      // A network hiccup: show the page, whose own API calls ask to log in if needed.
      .catch(() => setOk(true));
  }, [router, path, requireLogin]);

  return ok ? children : null;
}
