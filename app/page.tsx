import { getPublicListings } from "@/lib/listings";
import { getPublishedBlogs, type BlogPost } from "@/lib/blogs";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

// Editorial selections only affect the homepage. The archive keeps the original posts.
const highlights = [
  {
    slug: "antalya-escort-aramalarinda-sahte-profil-ve-dolandiricilik-belirtileri-mxvt42sd",
    title: "Sahte profiller nasıl anlaşılır?",
    excerpt: "Tutarsız açıklamalar, kalıp mesajlar ve peşin ödeme talepleri hangi durumlarda şüphe uyandırmalı? Bir profili incelerken dikkat edilecek noktalar.",
  },
  {
    slug: "antalya-escort-bayanlarda-mahremiyet-ve-dijital-guvenlik-mxw7ybp9",
    title: "Mesajlaşırken kişisel verilerinizi koruyun",
    excerpt: "İlk mesajdan itibaren hangi bilgileri kendinize saklamalısınız? Gizlilik ayarları ve kişisel bilgi paylaşımı için pratik öneriler.",
  },
  {
    slug: "antalya-escort-rehberi-beklentiler-ve-riza-mxwehtxh",
    title: "Karşılıklı rıza ve kişisel sınırlar",
    excerpt: "Beklentilerinizi nasıl açıkça ifade edebilirsiniz? Karşılıklı rızanın ne anlama geldiğini ve sınırlar değiştiğinde nasıl konuşulacağını öğrenin.",
  },
  {
    slug: "antalya-ve-turkiye-de-konaklama-ve-kisisel-guvenlik-rehberi-mxvt3ohm",
    title: "Antalya’da konaklama ve kişisel güvenlik",
    excerpt: "Konaklama yeri seçerken gizliliğinizi nasıl koruyabilirsiniz? Otel ve ev seçeneklerini değerlendirirken göz önünde bulundurmanız gerekenler.",
  },
  {
    slug: "antalya-eskort-aramalarinda-dogru-bilgi-ve-acik-iletisim-mxwcb5f7",
    title: "Profil bilgilerini doğrulama ve açık iletişim",
    excerpt: "Bir profildeki bilgileri nasıl kontrol edebilir, belirsiz noktaları nasıl sorabilirsiniz? Yanlış anlaşılmaları önlemek için iletişim önerileri.",
  },
];

function homepagePosts(posts: BlogPost[]) {
  const selected: Pick<BlogPost, "slug" | "title" | "excerpt" | "cover_image">[] = [];
  const seen = new Set<string>();
  const bySlug = new Map(posts.map(post => [post.slug, post]));
  const titleKey = (title: string) => title.trim().toLocaleLowerCase("tr").replace(/\s+/g, " ");

  // Never link to a removed or unpublished article. Fill gaps with distinct recent posts.
  for (const pick of highlights) {
    const post = bySlug.get(pick.slug);
    if (!post || seen.has(titleKey(post.title))) continue;
    seen.add(titleKey(post.title));
    seen.add(titleKey(pick.title));
    selected.push({ ...pick, cover_image: post.cover_image });
  }
  for (const post of posts) {
    if (selected.length === highlights.length) break;
    const key = titleKey(post.title);
    if (!key || seen.has(key)) continue;
    const summary = post.excerpt.trim().replace(/\s+/g, " ");
    const text = summary.startsWith(post.title) ? summary.slice(post.title.length).trim() : summary;
    const excerpt = text.length > 150 ? text.slice(0, 149).replace(/\s+\S*$/, "") + "…" : text;
    selected.push({ slug: post.slug, title: post.title, cover_image: post.cover_image, excerpt });
    seen.add(key);
  }
  // getPublishedBlogs returns newest first (created_at DESC, id DESC).
  // Preserve the editorial selection while presenting it in that same order.
  const order = new Map(posts.map((post, index) => [post.slug, index]));
  return selected.sort((a, b) => order.get(a.slug)! - order.get(b.slug)!);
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
