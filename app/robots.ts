import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: "https://antalya-wolf-03d1.vercel.app/sitemap.xml"
  };
}
