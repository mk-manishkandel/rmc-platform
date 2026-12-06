"use client";

/** Thin client for the django-allauth headless "browser" API (same-origin, session cookies). */

const BASE = "/api/auth/browser/v1";

export type AuthUser = { id: number; display: string; email: string };
export type AuthError = { message: string; code?: string; param?: string };
export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; pending?: string; errors: AuthError[] };

function csrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

async function ensureCsrf() {
  if (!csrfToken()) await fetch(`${BASE}/auth/session`, { credentials: "same-origin" });
}

async function call(method: string, path: string, body?: unknown): Promise<AuthResult> {
  if (method !== "GET") await ensureCsrf();
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(method !== "GET" ? { "X-CSRFToken": csrfToken() } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    return { ok: false, errors: [{ message: "Network error. Please try again." }] };
  }
  const json = await res.json().catch(() => ({}));
  if (res.ok && json?.meta?.is_authenticated) return { ok: true, user: json.data.user };
  if (res.status === 401) {
    const pending = json?.data?.flows?.find((f: { is_pending?: boolean }) => f.is_pending)?.id;
    return { ok: false, pending, errors: [] };
  }
  if (res.status === 409) {
    return { ok: false, errors: [{ message: "You are already logged in." }] };
  }
  if (res.ok) return { ok: false, errors: [] };
  return {
    ok: false,
    errors: json?.errors ?? [{ message: `Something went wrong (${res.status}).` }],
  };
}

export const auth = {
  session: () => call("GET", "/auth/session"),
  login: (email: string, password: string) => call("POST", "/auth/login", { email, password }),
  signup: (data: Record<string, unknown>) => call("POST", "/auth/signup", data),
  logout: () => call("DELETE", "/auth/session"),
  verifyEmail: (key: string) => call("POST", "/auth/email/verify", { key }),
  requestPasswordReset: (email: string) => call("POST", "/auth/password/request", { email }),
  resetPassword: (key: string, password: string) =>
    call("POST", "/auth/password/reset", { key, password }),
};

/** Google / ORCID login: a real form POST so the browser follows the OAuth redirect. */
export async function providerRedirect(provider: "google" | "orcid", next = "/dashboard") {
  await ensureCsrf();
  const form = document.createElement("form");
  form.method = "POST";
  form.action = `${BASE}/auth/provider/redirect`;
  const fields = {
    provider,
    callback_url: `${window.location.origin}${next}`,
    process: "login",
    csrfmiddlewaretoken: csrfToken(),
  };
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export function errorFor(errors: AuthError[], param: string): string | undefined {
  return errors.find((e) => e.param === param)?.message;
}

export function generalErrors(errors: AuthError[], known: string[]): string[] {
  return errors.filter((e) => !e.param || !known.includes(e.param)).map((e) => e.message);
}
