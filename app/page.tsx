import { getPublicListings } from "@/lib/listings";
import { getPublishedBlogs } from "@/lib/blogs";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [listings, blogs] = await Promise.all([getPublicListings(), getPublishedBlogs()]);
  return <HomeClient listings={listings} blogs={blogs.map(({ slug, title, excerpt, cover_image }) => ({ slug, title, excerpt, cover_image }))} />;
}
