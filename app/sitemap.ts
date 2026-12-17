import type { MetadataRoute } from "next";
import { getPublicListings } from "@/lib/listings";

export const dynamic = "force-dynamic";

const siteUrl = "https://www.antalyaescort.cloud";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await getPublicListings();

  return [
    {
      url: siteUrl,
      changeFrequency: "daily",
      priority: 1
    },
    ...listings.map((item) => ({
      url: `${siteUrl}/${encodeURIComponent(item.slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.7
    }))
  ];
}
