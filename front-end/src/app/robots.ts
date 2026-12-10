import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/accounts/login",
          "/accounts/register",
          "/explore",
          "/posts",
          "/posts/",
          "/reels",
          "/post/",
          "/story/",
          "/favicon.ico",
          "/icon-app-dark.png",
          "/og-image.png",
          "/og-square.png",
          "/icon-32.png",
          "/icon-48.png",
          "/icon-96.png",
          "/icon-192.png",
          "/icon-512.png",
          "/apple-touch-icon.png",
          "/Images/",
        ],
        disallow: ["/api/", "/setting", "/call-modal", "/messages", "/_next/data/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
