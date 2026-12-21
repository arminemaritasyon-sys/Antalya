import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedBlogs } from "@/lib/blogs";
import { getPublicListings } from "@/lib/listings";
import HomeClient from "../HomeClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Antalya Rehberi ve Blog Yazıları",
  description: "Antalya hakkında yayınlanan rehber yazıları, bilgilendirici içerikler ve güncel makaleler.",
  alternates: { canonical: "/blog" },
  openGraph: { siteName: "Antalya Vitrin", type: "website", url: "https://www.antalyaescort.cloud/blog", title: "Antalya Rehberi ve Blog Yazıları", description: "Antalya hakkında yayınlanan rehber yazıları ve bilgilendirici içerikler." }
};

export default async function BlogIndexPage() {
  const [posts, listings] = await Promise.all([getPublishedBlogs(), getPublicListings()]);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Antalya Rehberi ve Blog Yazıları",
    description: "Antalya hakkında yayınlanan rehber yazıları ve bilgilendirici içerikler.",
    url: "https://www.antalyaescort.cloud/blog",
    mainEntity: { "@type": "ItemList", itemListElement: posts.map((post, index) => ({ "@type": "ListItem", position: index + 1, url: "https://www.antalyaescort.cloud/blog/" + post.slug, name: post.title })) }
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <HomeClient listings={listings} showHomeSeo={false}>
      <section className="blog-index">
        <nav aria-label="Sayfa yolu"><Link href="/">Ana sayfa</Link> / <strong>Antalya Rehberi</strong></nav>
        <h1>Antalya Rehberi ve Blog Yazıları</h1>
        <p>Bu bölümde Antalya hakkında yayınlanmış rehber ve bilgilendirme yazılarını bulabilirsiniz. Her yazının yayın tarihi ve içeriği kendi sayfasında yer alır.</p>
        {posts.length ? <div className="blog-index-list">{posts.map(post => <article key={post.slug}>
          <h2><Link href={"/blog/" + post.slug}>{post.title}</Link></h2>
          {post.excerpt && <p>{post.excerpt}</p>}
          <Link className="blog-read-more" href={"/blog/" + post.slug}>Yazıyı oku</Link>
        </article>)}</div> : <p>Henüz yayınlanmış rehber yazısı bulunmuyor.</p>}
      </section>
    </HomeClient>
  </>;
}
