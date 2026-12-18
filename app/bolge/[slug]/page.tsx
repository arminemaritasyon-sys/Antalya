import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getPublicListings } from "@/lib/listings";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

function areaSlug(value: string) {
  return value.toLocaleLowerCase("tr-TR").replace(/ı/g,"i").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
}

async function getArea(slug: string) {
  const all = await getPublicListings();
  const items = all.filter(item => areaSlug(item.area) === slug);
  return items.length >= 2 ? { items, area: items[0].area } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await getArea(slug);
  if (!result) return { title: "Bölge bulunamadı | Antalya Vitrin", robots: { index: false, follow: false } };
  const title = `Antalya ${result.area} Profil ve İlan Rehberi`;
  const description = `Antalya ${result.area} bölgesinde yayınlanan ${result.items.length} profil kaydını ve ilan bilgilerini inceleyin. Bilgileri doğrudan ilan sahibiyle teyit edin.`;
  return {
    title, description,
    alternates: { canonical: `/bolge/${slug}` },
    openGraph: { type: "website", title, description, url: `https://www.antalyaescort.cloud/bolge/${slug}` }
  };
}

export default async function AreaPage({ params }: Props) {
  const { slug } = await params;
  const result = await getArea(slug);
  if (!result) notFound();
  const { items, area } = result;
  const title = `Antalya ${area} Profil ve İlan Rehberi`;
  const description = `Antalya ${area} bölgesinde yayınlanan ${items.length} profil kaydı. Kayıtların güncelliğini ve bilgilerin doğruluğunu ilan sahibiyle teyit edin.`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: `https://www.antalyaescort.cloud/bolge/${slug}`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `https://www.antalyaescort.cloud/${encodeURIComponent(item.slug)}`,
        name: item.name
      }))
    }
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <main className="portal area-page">
      <header className="site-header"><Link href="/" className="site-title">Antalya Vitrin</Link></header>
      <section className="area-page-content">
        <nav className="area-breadcrumb" aria-label="Sayfa yolu"><Link href="/">Ana sayfa</Link><span>/</span><strong>{area}</strong></nav>
        <p className="area-eyebrow">ANTALYA BÖLGE REHBERİ</p>
        <h1>{title}</h1>
        <p className="area-description">{description} Bu sayfa yalnızca bu bölgede yayınlanmış kayıtları listeler. Profil açıklamaları ve iletişim bilgileri kullanıcılar tarafından sağlanır; işlem yapmadan önce kimlik, yaş, rıza ve bilgilerin güncelliğini bağımsız olarak doğrulayın.</p>
        <h2>{area} bölgesindeki yayınlanmış profiller</h2>
        <div className="area-listing-grid">{items.map(item => <article className="area-listing-card" key={item.slug}>
          <Link href={"/"+item.slug}>
            {(item.coverImage || item.images?.[0]) ? <img src={item.coverImage || item.images![0]} alt={item.name+" profil görseli"} loading="lazy"/> : <div className="area-image-placeholder">{item.initials}</div>}
            <h3>{item.name}</h3>
            <p><MapPin size={14}/>{item.area}, Antalya · {item.age} yaş</p>
            <span>Profil bilgilerini görüntüle</span>
          </Link>
        </article>)}</div>
        <p className="area-legal-note">Yalnızca 18 yaş ve üzerindeki kişilere ait, açık rızayla paylaşılmış ve yasalara uygun içerikler yayınlanabilir. Şüpheli veya rıza dışı içerikleri bildirin.</p>
        <Link className="area-back-link" href="/">Antalya ana sayfasına dön</Link>
      </section>
      <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><span>© 2026 · 18+</span><Link href="/blog">Antalya Rehberi</Link></footer>
    </main>
  </>;
}
