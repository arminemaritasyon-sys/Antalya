import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedBlogs } from "@/lib/blogs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Antalya Gezi ve Şehir Rehberi",
  description: "Antalya gezi rotaları, plajlar, ulaşım, kültür ve şehir yaşamı hakkında faydalı rehber yazıları.",
  alternates: { canonical: "/blog" }
};

export default async function BlogPage() {
  const posts = await getPublishedBlogs();
  return (
    <main style={{ maxWidth: 1120, margin: "0 auto", padding: "48px 22px", color: "#242424" }}>
      <Link href="/" style={{ color: "inherit" }}>← Ana sayfa</Link>
      <header style={{ margin: "42px 0" }}>
        <p style={{ letterSpacing: 3, fontSize: 12 }}>ANTALYA • KEŞFET</p>
        <h1 style={{ fontSize: "clamp(36px,6vw,64px)", margin: "10px 0" }}>Antalya Rehberi</h1>
        <p style={{ maxWidth: 650, lineHeight: 1.8, color: "#666" }}>Şehri daha yakından tanımak için gezi rotaları, plajlar, ulaşım önerileri, kültür ve yerel yaşam rehberleri.</p>
      </header>
      {posts.length === 0 ? <p>Yeni rehber yazıları yakında burada.</p> : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 26 }}>
          {posts.map((post) => (
            <article key={post.id} style={{ borderTop: "1px solid #ddd", paddingTop: 18 }}>
              {post.cover_image && <Link href={"/blog/" + post.slug}><img src={post.cover_image} alt={post.title} loading="lazy" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, marginBottom: 14 }} /></Link>}
              <p style={{ fontSize: 12, color: "#8a6a45", letterSpacing: 1 }}>ANTALYA REHBERİ</p>
              <h2 style={{ fontSize: 25, lineHeight: 1.25 }}><Link href={"/blog/" + post.slug} style={{ color: "inherit", textDecoration: "none" }}>{post.title}</Link></h2>
              <p style={{ lineHeight: 1.7, color: "#666" }}>{post.excerpt}</p>
              <Link href={"/blog/" + post.slug}>Yazıyı oku →</Link>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
