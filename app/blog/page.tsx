import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getPublishedBlogs } from "@/lib/blogs";
import { getPublicListings } from "@/lib/listings";
import HomeClient from "../HomeClient";

export const dynamic = "force-dynamic";

const pageSize = 10;
const origin = "https://www.antalyaescort.cloud";
const heading = "Antalya Rehberi ve Blog Yazıları";
type Props = { searchParams: Promise<{ sayfa?: string | string[] }> };

function archivePath(page: number) {
  return page === 1 ? "/blog" : "/blog?sayfa=" + page;
}

async function currentPage(searchParams: Props["searchParams"]) {
  const { sayfa } = await searchParams;
  if (sayfa === undefined) return 1;
  if (sayfa === "1") permanentRedirect("/blog");
  if (typeof sayfa !== "string" || !/^[1-9]\d*$/.test(sayfa) || !Number.isSafeInteger(Number(sayfa))) notFound();
  return Number(sayfa);
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = await currentPage(searchParams);
  const title = page === 1 ? heading : heading + " · Sayfa " + page;
  const description = "Antalya hakkında rehberler, dijital gizlilik ve kişisel güvenlik yazıları." +
    (page === 1 ? "" : " Arşiv sayfası " + page + ".");
  const url = origin + archivePath(page);
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { siteName: "Antalya Vitrin", type: "website", url, title, description },
  };
}

function Pagination({ page, pages }: { page: number; pages: number }) {
  if (pages <= 1) return null;
  const first = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, index) => first + index);
  return (
    <nav className="blog-pagination" aria-label="Blog sayfaları">
      <div className="blog-page-numbers">
        {numbers.map(n => n === page
          ? <span key={n} aria-current="page" aria-label={n + ". sayfa"}>{n}</span>
          : <a key={n} href={archivePath(n) + "#yazilar"} aria-label={n + ". sayfa"}>{n}</a>
        )}
      </div>
      <div className="blog-page-directions">
        {page > 1 && <a rel="prev" href={archivePath(page - 1) + "#yazilar"}>Önceki</a>}
        <span>Sayfa {page} / {pages}</span>
        {page < pages && <a rel="next" href={archivePath(page + 1) + "#yazilar"}>Sonraki</a>}
      </div>
    </nav>
  );
}

export default async function BlogIndexPage({ searchParams }: Props) {
  const page = await currentPage(searchParams);
  const [posts, listings] = await Promise.all([getPublishedBlogs(), getPublicListings()]);
  const pages = Math.max(1, Math.ceil(posts.length / pageSize));
  if (page > pages) notFound();
  const start = (page - 1) * pageSize;
  const visible = posts.slice(start, start + pageSize);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: heading,
    url: origin + archivePath(page),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: visible.map((post, index) => ({
        "@type": "ListItem", position: start + index + 1, url: origin + "/blog/" + post.slug, name: post.title,
      })),
    },
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <HomeClient listings={listings} showHomeSeo={false}>
      <section id="yazilar" className="blog-index">
        <nav aria-label="Sayfa yolu"><Link href="/">Ana sayfa</Link> / <strong>Antalya Rehberi</strong></nav>
        <h1>{heading}{page > 1 ? " · Sayfa " + page : ""}</h1>
        {visible.length ? <div className="blog-index-list">{visible.map(post => <article key={post.slug}>
          <h2><Link href={"/blog/" + post.slug}>{post.title}</Link></h2>
          {post.excerpt && <p>{post.excerpt}</p>}
        </article>)}</div> : <p>Henüz yayınlanmış rehber yazısı bulunmuyor.</p>}
        <Pagination page={page} pages={pages} />
      </section>
    </HomeClient>
  </>;
}
