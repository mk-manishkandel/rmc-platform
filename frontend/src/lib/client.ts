"use client";

/** Browser-side calls to the Django API (same origin, session cookie + CSRF header). */

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | {
      ok: false;
      status: number;
      error: string;
      fields: Record<string, string[]>;
      data?: unknown;
    };

function csrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

async function ensureCsrf() {
  if (!csrfToken())
    await fetch("/api/auth/browser/v1/auth/session", {
      credentials: "same-origin",
    });
}

/** Turn a DRF error body into one readable message plus per-field messages. */
function readError(
  body: unknown,
  status: number,
): { error: string; fields: Record<string, string[]> } {
  const fields: Record<string, string[]> = {};
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (typeof b.detail === "string") return { error: b.detail, fields };
    for (const [k, v] of Object.entries(b)) {
      if (Array.isArray(v))
        fields[k] = v.map((x) =>
          typeof x === "string" ? x : JSON.stringify(x),
        );
      else if (typeof v === "string") fields[k] = [v];
    }
    const first = Object.values(fields)[0]?.[0];
    if (first) return { error: first, fields };
  }
  if (status === 413) return { error: "The file is too large.", fields };
  return {
    error: `Something went wrong (${status}). Please try again.`,
    fields,
  };
}

export async function api<T>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  if (method !== "GET") await ensureCsrf();
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(method !== "GET" ? { "X-CSRFToken": csrfToken() } : {}),
      },
      body: body
        ? isForm
          ? (body as FormData)
          : JSON.stringify(body)
        : undefined,
    });
  } catch {
    return {
      ok: false,
      status: 0,
      error: "Network error. Check your connection.",
      fields: {},
    };
  }
  if (res.status === 204)
    return { ok: true, status: 204, data: undefined as T };
  const data = await res.json().catch(() => null);
  if (res.ok) return { ok: true, status: res.status, data: data as T };
  return {
    ok: false,
    status: res.status,
    data,
    ...readError(data, res.status),
  };
}

/** Send the user to the login page and back here afterwards. */
export function goToLogin({ replace = false }: { replace?: boolean } = {}) {
  const next = window.location.pathname + window.location.search;
  const url = `/login?next=${encodeURIComponent(next)}`;
  // Full reload on purpose: the header must pick up the new session after login.
  // `replace` leaves the protected page out of the history, so Back does not return to it.
  if (replace) window.location.replace(url);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  else window.location.href = url;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
