import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getPublicListings } from "@/lib/listings";
import { locationSlug, MIN_LISTINGS_FOR_LOCATION_INDEX } from "@/lib/locations";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const siteUrl = "https://www.antalyaescort.cloud";

async function getCity(slug: string) {
  const all = await getPublicListings();
  const items = all.filter(item => locationSlug(item.city || "Antalya") === slug);
  return items.length ? { items, city: items[0].city || "Antalya", indexable: items.length >= MIN_LISTINGS_FOR_LOCATION_INDEX } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await getCity(slug);
  if (!result) return { title: "Konum sayfası bulunamadı", robots: { index: false, follow: false } };
  const title = `${result.city} Profil ve İlan Rehberi`;
  const description = `${result.city} genelinde yayınlanmış ${result.items.length} ilanı ve aktif ilçe sayfalarını inceleyin. Bölge bilgilerini ve ilan açıklamalarını doğrudan ilgili ilan sayfalarında kontrol edin.`;
  return { title, description, alternates: { canonical: `${siteUrl}/bolge/${slug}` }, robots: { index: result.indexable, follow: true }, openGraph: { siteName: "Antalya Vitrin", type: "website", title, description, url: `${siteUrl}/bolge/${slug}` } };
}

export default async function CityPage({ params }: Props) {
  const { slug } = await params;
  const result = await getCity(slug);
  if (!result) {
    const all = await getPublicListings();
    const legacy = all.filter(item => locationSlug(item.district || item.area || "") === slug);
    if (legacy.length > 0) redirect(`/bolge/${locationSlug(legacy[0].city || "Antalya")}/${slug}`);
    notFound();
  }
  const { items, city, indexable } = result;
  const districts = new Map<string, typeof items>();
  for (const item of items) {
    const district = (item.district || item.area || "").trim();
    if (!district) continue;
    districts.set(district, [...(districts.get(district) || []), item]);
  }
  const title = `${city} Profil ve İlan Rehberi`;
  const description = `${city} genelinde yayınlanmış ${items.length} ilan. Bu sayfa yalnızca mevcut ilanları ve yeterli içeriğe sahip ilçe bağlantılarını listeler.`;
  const data = { "@context":"https://schema.org", "@type":"CollectionPage", name:title, description, url:`${siteUrl}/bolge/${slug}`, mainEntity: { "@type":"ItemList", numberOfItems:items.length, itemListElement:items.map((item,index)=>({ "@type":"ListItem", position:index+1, url:`${siteUrl}/${encodeURIComponent(item.slug)}`, name:item.name })) } };
  return <main className="portal area-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,"\\u003c")}} />
    <header className="site-header"><Link href="/" className="site-title">Antalya Vitrin</Link></header>
    <section className="area-page-content">
      <nav className="area-breadcrumb" aria-label="Sayfa yolu"><Link href="/">Ana sayfa</Link><span>/</span><strong>{city}</strong></nav>
      <p className="area-eyebrow">ŞEHİR REHBERİ</p><h1>{title}</h1>{!indexable && <meta name="robots" content="noindex,follow"/>}
      <p className="area-description">{description} Yalnızca yayınlanmış ilanlar gösterilir. İlanlardaki bilgileri ve güncelliği doğrudan ilan sayfasından kontrol edin.</p>
      {districts.size>0 && <><h2>{city} ilçeleri</h2><ul className="profile-related-links">{Array.from(districts.entries()).filter(([,rows])=>rows.length>=MIN_LISTINGS_FOR_LOCATION_INDEX).map(([district])=><li key={district}><Link href={`/bolge/${slug}/${locationSlug(district)}`}>{city} {district} ilanları</Link></li>)}</ul></>}
      <h2>{city} genelindeki yayınlanmış ilanlar</h2>
      <div className="area-listing-grid">{items.map(item=><article className="area-listing-card" key={item.slug}><Link href={"/"+encodeURIComponent(item.slug)}>{(item.coverImage||item.images?.[0])?<img src={item.coverImage||item.images![0]} alt={item.name+" profil görseli"} loading="lazy"/>:<div className="area-image-placeholder">{item.initials}</div>}<h3>{item.name}</h3><p><MapPin size={14}/>{item.district||item.area}, {city} · {item.age} yaş</p><span>Profil bilgilerini görüntüle</span></Link></article>)}</div>
      <p className="area-legal-note">Yalnızca 18 yaş ve üzerindeki kişilere ait, paylaşım izni bulunan ve yasalara uygun içerikler yayınlanabilir.</p>
      <Link className="area-back-link" href="/">Ana sayfaya dön</Link>
    </section>
    <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><span>© 2026 · 18+</span><Link href="/blog">Rehber</Link></footer>
  </main>;
}
