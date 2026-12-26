import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/i18n/seo";
import { BLOCKED_BOTS } from "@/lib/seo/blocked-bots";
import { ROBOTS_DISALLOW } from "@/lib/seo/private-paths";

/** Shaxsiy bo'limlar, o'qish oynalari va API indekslanmaydi; sitemap manzili ko'rsatiladi. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ROBOTS_DISALLOW },
      { userAgent: BLOCKED_BOTS, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
