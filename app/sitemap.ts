import type { MetadataRoute } from "next";
import { getPublicListings } from "@/lib/listings";
import { getPublishedBlogs } from "@/lib/blogs";
import { locationSlug, MIN_LISTINGS_FOR_LOCATION_INDEX } from "@/lib/locations";

export const dynamic = "force-dynamic";
const siteUrl = "https://www.antalyaescort.cloud";

// Only publish known modification timestamps; never substitute the crawl time.
function validLastModified(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // A temporary database outage should not turn the sitemap into an HTTP 500.
  // Keep the root URL valid and include whichever content source is available.
  const [listingsResult, blogsResult] = await Promise.allSettled([
    getPublicListings(),
    getPublishedBlogs()
  ]);
  const listings = listingsResult.status === "fulfilled" ? listingsResult.value : [];
  const blogs = blogsResult.status === "fulfilled" ? blogsResult.value : [];

  if (listingsResult.status === "rejected") {
    console.error("Sitemap listing query failed:", listingsResult.reason);
  }
  if (blogsResult.status === "rejected") {
    console.error("Sitemap blog query failed:", blogsResult.reason);
  }

  const cities = new Map<string, { name: string; count: number }>();
  const districts = new Map<string, { city: string; district: string; count: number }>();

  for (const listing of listings) {
    const city = listing.city || "Antalya";
    const district = (listing.district || listing.area || "").trim();
    const cityKey = locationSlug(city);
    const cityRow = cities.get(cityKey) || { name: city, count: 0 };
    cityRow.count++;
    cities.set(cityKey, cityRow);
    if (district) {
      const districtKey = cityKey + "/" + locationSlug(district);
      const districtRow = districts.get(districtKey) || { city, district, count: 0 };
      districtRow.count++;
      districts.set(districtKey, districtRow);
    }
  }

  const blogDates = blogs.flatMap(post => {
    const modified = validLastModified(post.updated_at) ?? validLastModified(post.created_at);
    return modified ? [modified.getTime()] : [];
  });
  const latestBlogDate = blogDates.length ? new Date(Math.max(...blogDates)) : undefined;

  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    ...(blogs.length ? [{ url: `${siteUrl}/blog`, lastModified: latestBlogDate, changeFrequency: "weekly" as const, priority: 0.8 }] : []),
    ...blogs.map(post => ({ url: `${siteUrl}/blog/${encodeURIComponent(post.slug)}`, lastModified: validLastModified(post.updated_at) ?? validLastModified(post.created_at), changeFrequency: "monthly" as const, priority: 0.6 })),
    ...Array.from(cities.entries()).filter(([, row]) => row.count >= MIN_LISTINGS_FOR_LOCATION_INDEX).map(([slug]) => ({ url: `${siteUrl}/bolge/${slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...Array.from(districts.entries()).filter(([, row]) => row.count >= MIN_LISTINGS_FOR_LOCATION_INDEX).map(([path]) => ({ url: `${siteUrl}/bolge/${path}`, changeFrequency: "weekly" as const, priority: 0.65 })),
    ...listings.map(item => ({ url: `${siteUrl}/${encodeURIComponent(item.slug)}`, changeFrequency: "weekly" as const, priority: 0.7 }))
  ];
}
