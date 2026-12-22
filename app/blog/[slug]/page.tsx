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
      images: post.cover_image ? [{ url: post.cover_image, alt: post.title }] : []
    },
    twitter: {
      card: post.cover_image ? "summary_large_image" : "summary",
      title: post.seo_title || post.title,
      description: post.seo_description || post.excerpt,
      images: post.cover_image ? [post.cover_image] : []
    }
  };
}

function inlineContent(line: string, keyPrefix: string, allowedInternalPaths: Set<string>) {
  const tokenPattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\(\/[^)]*\))/g;
  return line.split(tokenPattern).filter(Boolean).map((part, index) => {
    const key = keyPrefix + index;
    const link = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/);
    if (link && allowedInternalPaths.has(link[2])) return <Link key={key} href={link[2]}>{link[1]}</Link>;
    if (link) return <span key={key}>{link[1]}</span>;
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

function articleContent(content: string, allowedInternalPaths: Set<string>) {
  // The article starts with H1; normalize an initial H3 to H2 for screen readers.
  let hasSectionHeading = false;
  return content.split(/\r?\n/).map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return null;
    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      return <hr key={index} style={{ border: 0, borderTop: "1px solid #e5e0dc", margin: "28px 0" }} />;
    }

    // The page title already supplies the article's single H1. Any H1 inside
    // generated body content is therefore rendered as an H2 section heading.
    const explicitHeading = trimmed.match(/^H([1-3])\s*:\s*(.+)$/i);
    const markdownHeading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const headingLevel = explicitHeading
      ? (explicitHeading[1] === "3" ? 3 : 2)
      : markdownHeading
        ? (markdownHeading[1].length === 3 ? 3 : 2)
        : 0;
    const headingText = explicitHeading?.[2] || markdownHeading?.[2];
    if ((headingLevel === 2 || (headingLevel === 3 && !hasSectionHeading)) && headingText) {
      hasSectionHeading = true;
      return <h2 key={index} style={{ fontSize: 26, lineHeight: 1.3, margin: "34px 0 14px" }}>{inlineContent(headingText, "h" + index, allowedInternalPaths)}</h2>;
    }
    if (headingLevel === 3 && headingText) {
      return <h3 key={index} style={{ fontSize: 21, lineHeight: 1.35, margin: "26px 0 12px" }}>{inlineContent(headingText, "h" + index, allowedInternalPaths)}</h3>;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      return <ul key={index} style={{ paddingLeft: 24, margin: "0 0 16px" }}><li style={{ fontSize: 17, lineHeight: 1.8 }}>{inlineContent(trimmed.replace(/^[-*]\s+/, ""), "l" + index, allowedInternalPaths)}</li></ul>;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      return <ol key={index} style={{ paddingLeft: 24, margin: "0 0 16px" }}><li style={{ fontSize: 17, lineHeight: 1.8 }}>{inlineContent(trimmed.replace(/^\d+\.\s+/, ""), "o" + index, allowedInternalPaths)}</li></ol>;
    }
    return <p key={index} style={{ fontSize: 17, lineHeight: 1.9, whiteSpace: "pre-wrap", margin: "0 0 20px" }}>{inlineContent(trimmed, "p" + index, allowedInternalPaths)}</p>;
  });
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
    image: post.cover_image ? [post.cover_image] : undefined,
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
        <section className="blog-detail-page">
          <article className="blog-detail-article">
            <h1 className="blog-detail-title">{post.title}</h1>
            {post.cover_image && <img className="blog-detail-cover" src={post.cover_image} alt={post.title} fetchPriority="high" />}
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
