import type { MetadataRoute } from "next";

const siteUrl = "https://www.antalyaescort.cloud";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: ["/", "/api/media/blog/"], disallow: ["/api/"] }
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl
  };
}
