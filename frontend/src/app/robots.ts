import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://rmc.bic.edu.np";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/api/", "/admin/", "/login", "/register"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
