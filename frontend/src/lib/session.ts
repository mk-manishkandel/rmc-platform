import "server-only";
import { cookies } from "next/headers";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

/**
 * Whether this request comes from a signed-in user. Visitors without a session cookie
 * cost nothing; with one, the API confirms it is still valid.
 */
export async function isSignedIn(): Promise<boolean> {
  const jar = await cookies();
  const session = jar.get("sessionid");
  if (!session) return false;
  try {
    const res = await fetch(`${API}/api/v1/me/`, {
      headers: {
        Accept: "application/json",
        Cookie: `sessionid=${session.value}`,
      },
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false; // API unreachable: show the public page rather than fail.
  }
}
