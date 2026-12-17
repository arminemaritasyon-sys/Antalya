import type { MetadataRoute } from "next";

const siteUrl = "https://www.antalyaescort.cloud";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/yonetim", "/api", "/blog-panel"] }
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl
  };
}
