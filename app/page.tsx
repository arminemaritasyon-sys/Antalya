import { getPublicListings } from "@/lib/listings";
import { getPublishedBlogs } from "@/lib/blogs";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Keep the public homepage available even if the database is temporarily
  // unreachable during the Cloudflare migration. No data is changed here.
  const [listingsResult, blogsResult] = await Promise.allSettled([
    getPublicListings(),
    getPublishedBlogs(),
  ]);

  if (listingsResult.status === "rejected") {
    console.error("Homepage listings query failed:", listingsResult.reason);
  }
  if (blogsResult.status === "rejected") {
    console.error("Homepage blog query failed:", blogsResult.reason);
  }

  const listings = listingsResult.status === "fulfilled" ? listingsResult.value : [];
  const blogs = blogsResult.status === "fulfilled" ? blogsResult.value : [];

  return (
    <HomeClient
      listings={listings}
      blogs={blogs.map(({ slug, title, excerpt, cover_image }) => ({
        slug,
        title,
        excerpt,
        cover_image,
      }))}
    />
  );
}
