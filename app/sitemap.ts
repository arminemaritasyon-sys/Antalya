import type { MetadataRoute } from "next";
import { listings } from "./data";

const base = "https://antalya-wolf-03d1.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: base, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    ...listings.map((item) => ({
      url: base + "/" + item.slug,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.7
    }))
  ];
}
