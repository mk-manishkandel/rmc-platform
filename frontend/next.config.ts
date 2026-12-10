import type { NextConfig } from "next";

// Where the Next.js server reaches Django (inside Docker: http://api:8000).
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8000";
const isDev = process.env.NODE_ENV !== "production";

// Next.js inlines its bootstrap scripts, so script-src needs 'unsafe-inline' without a nonce;
// the policy still blocks scripts from other origins, plugins, framing and <base> hijacks.
// pdf.js runs its worker from our origin (blob: as a fallback) and may use WebAssembly.
// The dev server's hot reload needs eval, so 'unsafe-eval' is allowed only in development.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://cloudflareinsights.com${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "frame-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Django URLs end in "/": pass them through untouched instead of redirecting.
  skipTrailingSlashRedirect: true,
  // In production Traefik sends /api and /admin straight to Django; these rewrites make
  // the same paths work locally and when the frontend is reached directly.
  async rewrites() {
    // `:path*` drops a trailing slash, so slash-ended paths get their own rule first.
    return ["api", "admin", "static-api"].flatMap((prefix) => [
      { source: `/${prefix}/:path*/`, destination: `${API_INTERNAL_URL}/${prefix}/:path*/` },
      { source: `/${prefix}/:path*`, destination: `${API_INTERNAL_URL}/${prefix}/:path*` },
    ]);
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(isDev
            ? []
            : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
        ],
      },
      {
        // Pages only: /api, /admin and /static-api are Django's, which sets its own headers
        // (the admin theme needs inline scripts this policy would block).
        source: "/((?!api/|api$|admin/|admin$|static-api/).*)",
        headers: [{ key: "Content-Security-Policy", value: CSP }],
      },
    ];
  },
};

export default nextConfig;
