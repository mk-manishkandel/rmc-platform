"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { goToLogin } from "@/lib/client";

type State = "checking" | "ok" | "failed";

/**
 * With `requireLogin` (the dashboard), nothing is shown until the API confirms the
 * visitor is signed in; anyone signed out goes to the login page and back here
 * afterwards. Without it, the page shows its own sign-in prompt. Signed-in users whose
 * profile is incomplete (e.g. right after "Sign in with Google") go to the profile setup
 * page first. The API enforces the same rules on its own.
 */
export function ProfileGate({
  children,
  requireLogin = false,
  fallback = null,
}: {
  children: ReactNode;
  requireLogin?: boolean;
  /** Shown while the check runs, e.g. a skeleton of the page. */
  fallback?: ReactNode;
}) {
  const router = useRouter();
  const path = usePathname();
  const [state, setState] = useState<State>("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetch("/api/v1/me/", { credentials: "same-origin", cache: "no-store" })
      .then(async (r) => {
        if (!live) return;
        if (requireLogin && (r.status === 401 || r.status === 403))
          // Replace, so Back goes to the page before, not to this one again.
          return goToLogin({ replace: true });
        if (requireLogin && !r.ok) return setState("failed");
        const me: { profile_complete?: boolean } | null = r.ok
          ? await r.json()
          : null;
        if (me && !me.profile_complete) {
          router.replace(`/account?setup=1&next=${encodeURIComponent(path)}`);
        } else setState("ok");
      })
      .catch(() => {
        if (!live) return;
        // Without a confirmed login the dashboard stays hidden; elsewhere the page's
        // own API calls ask to log in if needed.
        setState(requireLogin ? "failed" : "ok");
      });
    return () => {
      live = false;
    };
  }, [router, path, requireLogin, attempt]);

  useEffect(() => {
    if (!requireLogin) return;
    // A page restored from the browser's back/forward cache skips the check above:
    // reload it so the check runs again (the person may have logged out meanwhile).
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [requireLogin]);

  if (state === "failed")
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-600">
        <p>We could not check that you are logged in.</p>
        <button
          type="button"
          onClick={() => {
            setState("checking");
            setAttempt((n) => n + 1);
          }}
          className="mt-4 rounded-md bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-800"
        >
          Try again
        </button>
      </div>
    );
  return state === "ok" ? children : fallback;
}
