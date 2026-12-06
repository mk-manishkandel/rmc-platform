import type { NextConfig } from "next";

// Where the Next.js server reaches Django (inside Docker: http://api:8000).
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // In production Traefik sends /api and /admin straight to Django; these rewrites make
  // the same paths work locally and when the frontend is reached directly.
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${API_INTERNAL_URL}/api/:path*` },
      { source: "/admin/:path*", destination: `${API_INTERNAL_URL}/admin/:path*` },
      { source: "/static-api/:path*", destination: `${API_INTERNAL_URL}/static-api/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
