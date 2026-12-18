import type { MetadataRoute } from "next";
import { getPublicListings } from "@/lib/listings";
import { getPublishedBlogs } from "@/lib/blogs";

export const dynamic = "force-dynamic";
const siteUrl = "https://www.antalyaescort.cloud";

function areaSlug(value: string) {
  return value.toLocaleLowerCase("tr-TR").replace(/ı/g,"i").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [listings, blogs] = await Promise.all([getPublicListings(), getPublishedBlogs()]);
  const groupedAreas = new Map<string, number>();
  for (const listing of listings) {
    const slug = areaSlug(listing.area);
    groupedAreas.set(slug, (groupedAreas.get(slug) || 0) + 1);
  }
  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    ...(blogs.length ? [{ url: `${siteUrl}/blog`, changeFrequency: "weekly" as const, priority: 0.8 }] : []),
    ...blogs.map(post => ({ url: `${siteUrl}/blog/${encodeURIComponent(post.slug)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...Array.from(groupedAreas.entries()).filter(([,count]) => count >= 2).map(([slug]) => ({ url: `${siteUrl}/bolge/${slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...listings.map(item => ({ url: `${siteUrl}/${encodeURIComponent(item.slug)}`, changeFrequency: "weekly" as const, priority: 0.7 }))
  ];
}
