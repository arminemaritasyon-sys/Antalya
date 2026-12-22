import { articleContent } from "../ArticleBody";
import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedBlog, getPublishedBlogs } from "@/lib/blogs";
import { getPublicListings } from "@/lib/listings";
import HomeClient from "../../HomeClient";
import { notFound } from "next/navigation";
import { getIndexedLocationPaths } from "@/lib/locations";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedBlog(slug);
  if (!post) return { title: "Yazı bulunamadı" };
  return {
    title: post.seo_title || post.title,
    description: post.seo_description || post.excerpt,
    keywords: post.keywords,
    alternates: { canonical: "/blog/" + post.slug },
    openGraph: {
      type: "article",
      siteName: "Antalya Vitrin",
      url: "https://www.antalyaescort.cloud/blog/" + post.slug,
      title: post.seo_title || post.title,
      description: post.seo_description || post.excerpt,
      images: post.cover_image ? [{ url: post.cover_image, alt: post.cover_alt || post.title }] : []
    },
    twitter: {
      card: post.cover_image ? "summary_large_image" : "summary",
      title: post.seo_title || post.title,
      description: post.seo_description || post.excerpt,
      images: post.cover_image ? [post.cover_image] : []
    }
  };
}

export default async function BlogDetail({ params }: Props) {
  const { slug } = await params;
  const post = await getPublishedBlog(slug);
  if (!post) notFound();
  const articleUrl = "https://www.antalyaescort.cloud/blog/" + post.slug;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seo_description || post.excerpt,
    image: post.cover_image ? [new URL(post.cover_image, articleUrl).href] : undefined,
    datePublished: post.created_at,
    dateModified: post.updated_at,
    mainEntityOfPage: articleUrl,
    author: { "@type": "Organization", name: "Antalya Rehberi" },
    publisher: { "@type": "Organization", name: "Antalya Rehberi" },
    keywords: post.keywords.join(", ")
  };
  const [listings, allPosts] = await Promise.all([getPublicListings(), getPublishedBlogs()]);
  const allowedInternalPaths = new Set<string>([
    "/", "/blog", ...getIndexedLocationPaths(listings),
    ...listings.map(item => "/" + encodeURIComponent(item.slug)),
    ...allPosts.map(item => "/blog/" + item.slug)
  ]);
  const relatedPosts = allPosts.filter((item) => item.slug !== post.slug).slice(0, 6);
  const publishedDate = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(post.created_at));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <HomeClient listings={listings} showHomeSeo={false}>
        <section id="makale" className="blog-detail-page">
          <article className="blog-detail-article">
            <h1 className="blog-detail-title">{post.title}</h1>
            {post.cover_image && <img className="blog-detail-cover" src={post.cover_image} alt={post.cover_alt || post.title} fetchPriority="high" />}
            <div className="blog-detail-meta">By <strong>Admin</strong> on {publishedDate}</div>
            {post.excerpt && <p className="blog-detail-excerpt">{post.excerpt}</p>}
            <div className="blog-detail-content">{articleContent(post.content, allowedInternalPaths)}</div>
            {post.keywords.length > 0 && <div className="blog-detail-tags">{post.keywords.join(" · ")}</div>}
            <div className="blog-detail-share"><strong>Share</strong><a className="share-pill" href={"https://wa.me/?text=" + encodeURIComponent(post.title + " " + articleUrl)} target="_blank" rel="noopener noreferrer">● Share</a><a className="share-circle facebook" aria-label="Facebook'ta paylaş" href={"https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(articleUrl)} target="_blank" rel="noopener noreferrer">f</a><a className="share-circle twitter" aria-label="X'te paylaş" href={"https://twitter.com/intent/tweet?url=" + encodeURIComponent(articleUrl) + "&text=" + encodeURIComponent(post.title)} target="_blank" rel="noopener noreferrer">𝕏</a><a className="share-circle reddit" aria-label="Reddit'te paylaş" href={"https://www.reddit.com/submit?url=" + encodeURIComponent(articleUrl) + "&title=" + encodeURIComponent(post.title)} target="_blank" rel="noopener noreferrer">r</a><a className="share-circle google" aria-label="Google paylaşım bağlantısı" href={"mailto:?subject=" + encodeURIComponent(post.title) + "&body=" + encodeURIComponent(articleUrl)}>G</a><a className="share-circle email" aria-label="E-posta ile paylaş" href={"mailto:?subject=" + encodeURIComponent(post.title) + "&body=" + encodeURIComponent(articleUrl)}>✉</a></div>
          </article>
          {relatedPosts.length > 0 && <section className="blog-related"><h2>Related Posts</h2><div>{relatedPosts.map((item) => <Link href={"/blog/" + item.slug} key={item.slug}>{item.cover_image && <img src={item.cover_image} alt="" loading="lazy"/>}<span>{item.title}</span></Link>)}</div></section>}
        </section>
      </HomeClient>
    </>
  );
}
