import { getPublicListings } from "@/lib/listings";
import { getPublishedBlogs, type BlogPost } from "@/lib/blogs";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

// Match the blog archive: getPublishedBlogs is ordered by created_at DESC, id DESC.
// Only published posts are returned; the homepage displays the first five.
function homepagePosts(posts: BlogPost[]) {
  return posts.slice(0, 5).map(post => {
    const summary = post.excerpt.trim().replace(/\s+/g, " ");
    const text = summary.startsWith(post.title) ? summary.slice(post.title.length).trim() : summary;
    const excerpt = text.length > 150 ? text.slice(0, 149).replace(/\s+\S*$/, "") + "…" : text;
    return { slug: post.slug, title: post.title, cover_image: post.cover_image, excerpt };
  });
}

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

  return <HomeClient listings={listings} blogs={homepagePosts(blogs)} />;
}
