import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getPublicListings } from "@/lib/listings";
import { locationSlug, MIN_LISTINGS_FOR_LOCATION_INDEX } from "@/lib/locations";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string; district: string }> };
const siteUrl = "https://www.antalyaescort.cloud";

async function getDistrict(citySlug: string, districtSlug: string) {
  const all = await getPublicListings();
  const items = all.filter(item =>
    locationSlug(item.city || "Antalya") === citySlug &&
    locationSlug(item.district || item.area || "") === districtSlug
  );
  return items.length ? { items, city: items[0].city || "Antalya", district: items[0].district || items[0].area, indexable: items.length >= MIN_LISTINGS_FOR_LOCATION_INDEX } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, district } = await params;
  const result = await getDistrict(slug, district);
  if (!result) return { title: "İlçe sayfası bulunamadı", robots: { index: false, follow: false } };
  const title = `${result.city} ${result.district} Profil ve İlan Rehberi`;
  const description = `${result.city} ${result.district} bölgesinde yayınlanmış ${result.items.length} ilanı inceleyin. Profil açıklamalarını ve güncel bilgileri ilan sayfalarında kontrol edin.`;
  return { title, description, alternates: { canonical: `${siteUrl}/bolge/${slug}/${district}` }, robots: { index: result.indexable, follow: true }, openGraph: { siteName: "Antalya Vitrin", type: "website", title, description, url: `${siteUrl}/bolge/${slug}/${district}` } };
}

export default async function DistrictPage({ params }: Props) {
  const { slug: citySlug, district: districtSlug } = await params;
  const result = await getDistrict(citySlug, districtSlug);
  if (!result) notFound();
  const { items, city, district, indexable } = result;
  const title = `${city} ${district} Profil ve İlan Rehberi`;
  const description = `${city} ${district} bölgesinde yayınlanmış ${items.length} ilan. Yalnızca mevcut ilanlar listelenir; ilan bilgilerini doğrudan ilgili sayfada kontrol edin.`;
  const data = { "@context":"https://schema.org", "@type":"CollectionPage", name:title, description, url:`${siteUrl}/bolge/${citySlug}/${districtSlug}`, mainEntity:{ "@type":"ItemList", numberOfItems:items.length, itemListElement:items.map((item,index)=>({ "@type":"ListItem", position:index+1, url:`${siteUrl}/${encodeURIComponent(item.slug)}`, name:item.name })) } };
  return <main className="portal area-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,"\\u003c")}} />
    <header className="site-header"><Link href="/" className="site-title">Antalya Vitrin</Link></header>
    <section className="area-page-content">
      <nav className="area-breadcrumb" aria-label="Sayfa yolu"><Link href="/">Ana sayfa</Link><span>/</span><Link href={`/bolge/${citySlug}`}>{city}</Link><span>/</span><strong>{district}</strong></nav>
      <p className="area-eyebrow">İLÇE REHBERİ</p><h1>{title}</h1>{!indexable && <meta name="robots" content="noindex,follow"/>}
      <p className="area-description">{description} Sayfadaki kayıtlar ilan sahiplerinin paylaştığı bilgilerden oluşur. Bilgilerin doğruluğunu ve güncelliğini ayrıca teyit edin.</p>
      <h2>{district} bölgesindeki yayınlanmış ilanlar</h2>
      <div className="area-listing-grid">{items.map(item=><article className="area-listing-card" key={item.slug}><Link href={"/"+encodeURIComponent(item.slug)}>{(item.coverImage||item.images?.[0])?<img src={item.coverImage||item.images![0]} alt={item.name+" profil görseli"} loading="lazy"/>:<div className="area-image-placeholder">{item.initials}</div>}<h3>{item.name}</h3><p><MapPin size={14}/>{district}, {city} · {item.age} yaş</p><span>Profil bilgilerini görüntüle</span></Link></article>)}</div>
      <p className="area-legal-note">Yalnızca 18 yaş ve üzerindeki kişilere ait, paylaşım izni bulunan ve yasalara uygun içerikler yayınlanabilir.</p>
      <Link className="area-back-link" href={`/bolge/${citySlug}`}>{city} sayfasına dön</Link>
    </section>
    <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><span>© 2026 · 18+</span><Link href="/blog">Rehber</Link></footer>
  </main>;
}
