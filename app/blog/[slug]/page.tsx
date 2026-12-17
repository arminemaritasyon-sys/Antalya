import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedBlog } from "@/lib/blogs";
import { getPublicListings } from "@/lib/listings";
import HomeClient from "../../HomeClient";
import { notFound } from "next/navigation";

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

function inlineContent(line: string, keyPrefix: string) {
  const parts = line.split(/(\[[^\]]+\]\(\/[^)]*\))/g);
  return parts.map((part, index) => {
    const match = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/);
    return match ? <Link key={keyPrefix + index} href={match[2]}>{match[1]}</Link> : part;
  });
}

function articleContent(content: string) {
  return content.split(/\r?\n/).map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("## ")) return <h2 key={index} style={{ fontSize: 26, lineHeight: 1.3, margin: "34px 0 14px" }}>{inlineContent(trimmed.slice(3), "h" + index)}</h2>;
    if (trimmed.startsWith("### ")) return <h3 key={index} style={{ fontSize: 21, lineHeight: 1.35, margin: "26px 0 12px" }}>{inlineContent(trimmed.slice(4), "h" + index)}</h3>;
    if (/^[-*] /.test(trimmed)) return <ul key={index} style={{ paddingLeft: 24, margin: "0 0 16px" }}><li style={{ fontSize: 17, lineHeight: 1.8 }}>{inlineContent(trimmed.slice(2), "l" + index)}</li></ul>;
    if (/^\d+\. /.test(trimmed)) return <ol key={index} style={{ paddingLeft: 24, margin: "0 0 16px" }}><li style={{ fontSize: 17, lineHeight: 1.8 }}>{inlineContent(trimmed.replace(/^\d+\. /, ""), "o" + index)}</li></ol>;
    return <p key={index} style={{ fontSize: 17, lineHeight: 1.9, whiteSpace: "pre-wrap", margin: "0 0 20px" }}>{inlineContent(trimmed, "p" + index)}</p>;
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
  const listings = await getPublicListings();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <HomeClient listings={listings}>
        <section style={{ maxWidth: 900, margin: "0 auto", padding: "30px 18px 46px", color: "#242424", background: "#fff", width: "100%" }}>
          <article>
            <p style={{ fontSize: 12, letterSpacing: 2, color: "#8a6a45" }}>ANTALYA • YETİŞKİNLERE ÖZEL REHBER</p>
            <h1 style={{ fontSize: "clamp(30px,6vw,48px)", lineHeight: 1.15, margin: "10px 0 16px" }}>{post.title}</h1>
            {post.excerpt && <p style={{ fontSize: 18, lineHeight: 1.7, color: "#666" }}>{post.excerpt}</p>}
            {post.cover_image && <img src={post.cover_image} alt={post.title} fetchPriority="high" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, margin: "18px 0" }} />}
            <div style={{ height: 1, background: "#ddd", margin: "24px 0" }} />
            <div>{articleContent(post.content)}</div>
          </article>
        </section>
      </HomeClient>
    </>
  );
}
