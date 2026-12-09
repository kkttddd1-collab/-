import type { MetadataRoute } from "next";

const SITE_URL = process.env.APP_URL?.trim() || "https://xn--80aaacw2alegedzi8q.xn--p1ai";

/** Что можно индексировать: открытые страницы. Личные разделы, админка и API закрыты. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/profile", "/reset-password", "/print"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
