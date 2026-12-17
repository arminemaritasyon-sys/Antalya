import type { MetadataRoute } from "next";
import { getPublicListings } from "@/lib/listings";
import { getPublishedBlogs } from "@/lib/blogs";

export const dynamic = "force-dynamic";

const siteUrl = "https://www.antalyaescort.cloud";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [listings, blogs] = await Promise.all([getPublicListings(), getPublishedBlogs()]);

  return [
    {
      url: siteUrl,
      changeFrequency: "daily",
      priority: 1
    },
    { url: `${siteUrl}/blog`, changeFrequency: "weekly", priority: 0.8 },
    ...blogs.map((post) => ({ url: `${siteUrl}/blog/${encodeURIComponent(post.slug)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...listings.map((item) => ({
      url: `${siteUrl}/${encodeURIComponent(item.slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.7
    }))
  ];
}
