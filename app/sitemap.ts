import type { MetadataRoute } from "next";
import { listings } from "./data";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://antalyaescort.cloud";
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
