import type { MetadataRoute } from "next";

const SITE_URL = process.env.APP_URL?.trim() || "https://xn--80aaacw2alegedzi8q.xn--p1ai";

/** Открытые страницы для поисковиков. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/recipes", "/help", "/register", "/login", "/privacy", "/terms"];
  return paths.map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: p === "/" ? "weekly" : "monthly" }));
}
