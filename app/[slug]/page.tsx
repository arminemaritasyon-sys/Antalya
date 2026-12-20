import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicListing, getPublicListings } from "@/lib/listings";
import { ArrowLeft, MapPin, ShieldCheck, UserRound } from "lucide-react";
import ListingGallery from "./ListingGallery";
import { locationSlug } from "@/lib/locations";

export const dynamic = "force-dynamic";
const siteUrl = "https://www.antalyaescort.cloud";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await getPublicListing(slug);
  if (!item) return { title: "İlan bulunamadı | Antalya Vitrin", robots: { index: false, follow: false } };

  const city = item.city || "Antalya";
  const area = item.district || item.area.replace(/^Antalya\s+/i, "").trim() || "Merkez";
  const title = (item.seoTitle?.trim() || `${item.name} | ${city} ${area} Profil Bilgileri`).slice(0, 65);
  const fallbackDescription = `${item.name} profili: ${city} ${area} konum bilgisi, yayınlanan fotoğraflar ve ilan açıklamasını inceleyin.`;
  const plainDescription = (item.description || "").replace(/[^\p{L}\p{N}\s.,!?-]/gu, " ").replace(/\s+/g, " ").trim();
  const description = (item.seoDescription?.trim() || (plainDescription.length >= 35 ? plainDescription : fallbackDescription)).replace(/\s+/g, " ").slice(0, 160);
  const image = item.coverImage || item.images?.[0];

  return {
    title,
    description,
    keywords: [item.name, `${city} ${area}`, `${item.area} profil`, `${city} profil ilanları`],
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    alternates: { canonical: `${siteUrl}/${encodeURIComponent(item.slug)}` },
    openGraph: { title, description, type: "profile", locale: "tr_TR", url: `${siteUrl}/${encodeURIComponent(item.slug)}`, images: image ? [{ url: image, alt: `${item.name} ${city} ${area} profil fotoğrafı` }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: image ? [image] : undefined }
  };
}

function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\u003c") };
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [item, allListings] = await Promise.all([getPublicListing(slug), getPublicListings()]);
  if (!item) notFound();

  const city = item.city || "Antalya";
  const area = item.district || item.area.replace(/^Antalya\s+/i, "").trim() || "Merkez";
  const cleanDescription = (item.description || "").replace(/[^\p{L}\p{N}\s.,!?-]/gu, " ").replace(/\s+/g, " ").trim();
  const profileDescription = cleanDescription.length >= 35 ? cleanDescription : "";
  const topicTags = (item.tags || []).filter(Boolean).slice(0, 8);
  const topicText = topicTags.length ? topicTags.join(", ") : "profil açıklaması ve fotoğraf galerisi";
  const seed = Array.from(item.slug).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const intros = [
    `${item.name} profili, ${city} ${area} bölgesi için yayınlanan ilanlar arasında yer alır. Bu sayfada profilin mevcut açıklamasını, yaş bilgisini ve fotoğraf galerisini bir arada inceleyebilirsiniz.`,
    `${city} ${area} profil aramalarında ${item.name} ilanı; konum bilgisi, profil açıklaması ve yayınlanmış fotoğrafları tek sayfada sunar. İlanın güncel bilgilerini aşağıdan kontrol edebilirsiniz.`,
    `${item.name} için hazırlanan bu ilan detayında ${city} ${area} konumu ve ilan sahibinin paylaştığı profil bilgileri bulunur. Fotoğrafları, etiketleri ve açıklamayı birlikte değerlendirebilirsiniz.`
  ];
  const seoText = `${intros[seed % intros.length]} ${profileDescription ? profileDescription + " " : ""}${item.age ? `Profilde ${item.age} yaş bilgisi yer alır. ` : ""}${item.images?.length ? `Fotoğraf galerisinde ${item.images.length} görsel yayınlanmıştır. ` : ""}${topicTags.length ? `İlan etiketleri: ${topicText}. ` : ""}Bu sayfadaki bilgiler ilan sahibi tarafından sağlanan mevcut içeriklerle sınırlıdır; belirtilmeyen özellikler hakkında varsayım yapılmaz. ${city} genelindeki diğer ilanları da inceleyerek konum ve yayınlanan profil bilgilerini karşılaştırabilirsiniz. İletişim kurmadan önce açıklamanın ve görsellerin güncel olduğunu kontrol edin.`;
  const related = allListings.filter((entry) => entry.slug !== item.slug && (entry.city || "Antalya") === city && (entry.district || entry.area).toLocaleLowerCase("tr-TR") === area.toLocaleLowerCase("tr-TR")).concat(allListings.filter((entry) => entry.slug !== item.slug && (entry.city || "Antalya") === city && (entry.district || entry.area).toLocaleLowerCase("tr-TR") !== area.toLocaleLowerCase("tr-TR"))).slice(0, 4);
  const digits = (item.contactPhone || "").replace(/\D/g, "");
  const whatsappNumber = digits.startsWith("90") ? digits : digits.startsWith("0") ? "9" + digits : digits.length === 10 ? "90" + digits : digits;
  const whatsappMessage = encodeURIComponent("Merhaba Antalya vitrin sitesinden yazıyorum bilgi alabilir miyim");
  const whatsappUrl = whatsappNumber.length >= 12 ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}` : `https://wa.me/?text=${whatsappMessage}`;

  const canonical = `${siteUrl}/${encodeURIComponent(item.slug)}`;
  const description = item.seoDescription?.trim() || profileDescription || seoText.slice(0, 300);
  const images = (item.images?.length ? item.images : item.coverImage ? [item.coverImage] : []).map((url, index) => ({
    "@type": "ImageObject",
    contentUrl: url,
    name: `${item.name} - ${city} ${area} profil fotoğrafı ${index + 1}`,
    caption: `${item.name} profil galerisi, ${city} ${area}`
  }));
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: item.seoTitle?.trim() || `${item.name} | ${city} ${area} Profil Bilgileri`,
      description,
      url: canonical,
      inLanguage: "tr-TR",
      primaryImageOfPage: images[0] || undefined,
      breadcrumb: { "@id": `${canonical}#breadcrumb` }
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "@id": `${canonical}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Ana Sayfa", item: siteUrl },
        { "@type": "ListItem", position: 2, name: city, item: `${siteUrl}/bolge/${locationSlug(city)}` },
        { "@type": "ListItem", position: 3, name: area, item: `${siteUrl}/bolge/${locationSlug(city)}/${locationSlug(area)}` },
        { "@type": "ListItem", position: 4, name: item.name, item: canonical }
      ]
    },
    ...images.map((image) => ({ "@context": "https://schema.org", ...image }))
  ];

  return (
    <main className="detail-page detail-rework">
      {structuredData.map((data, index) => <script key={index} type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />)}
      <header className="detail-header">
        <div className="detail-header-inner">
          <Link href="/" className="detail-brand"><span className="detail-brand-mark">AV</span><span className="detail-brand-name">ANTALYA <b>VİTRİN</b></span></Link>
          <Link href="/" className="detail-header-back"><ArrowLeft size={17} /> İlanlara dön</Link>
        </div>
      </header>

      <div className="detail-container">
        <nav className="detail-breadcrumb" aria-label="Sayfa yolu">
          <Link href="/">Ana sayfa</Link><span>/</span><Link href={`/bolge/${locationSlug(city)}`}>{city}</Link><span>/</span><Link href={`/bolge/${locationSlug(city)}/${locationSlug(area)}`}>{area}</Link><span>/</span><strong>{item.name}</strong>
        </nav>

        <article className="detail-card">
          <section className="profile-hero" aria-label={item.name + " fotoğrafları"}>
            <ListingGallery images={item.images || (item.coverImage ? [item.coverImage] : [])} name={item.name} area={item.area} initials={item.initials} />
            <div className="profile-hero-count">{item.images?.length ? `${item.images.length} fotoğraf` : "Profil fotoğrafı"}</div>
          </section>

          <section className="profile-heading">
            <div className="profile-heading-main">
              <div className="profile-location"><MapPin size={17} /> {city.toLocaleUpperCase("tr-TR")} / {area.toLocaleUpperCase("tr-TR")}</div>
              <h1>{item.name}</h1>
              <p><MapPin size={17} /> {area}, {city} <span>•</span> <UserRound size={17} /> {item.age} yaş</p>
            </div>
            <div className="profile-age-box"><strong>{item.age}</strong><span>YAŞ</span></div>
          </section>

          <section className="profile-details">
            <h2>{item.name} profil bilgileri</h2>
            <p className="profile-description">{profileDescription || `${item.name} profili için ilan sahibi tarafından kısa bir açıklama eklenmemiştir. Yayınlanan fotoğrafları ve ilan bilgilerini inceleyebilirsiniz.`}</p>
            {item.tags.length > 0 && <div className="profile-tags">{item.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
          </section>

          <section className="profile-local-seo">
            <h2>{city} {area} profil ve ilan bilgileri</h2>
            <p>{seoText}</p>
          </section>
          <section className="profile-local-seo">
            <h2>{item.name} ilanında yer alan profil ayrıntıları</h2>
            <p>{item.name} profiline ait bu sayfada {item.age ? `${item.age} yaş bilgisi, ` : ""}{item.images?.length ? `${item.images.length} fotoğraflık galeri, ` : ""}{area}, {city} konumu ve ilan sahibinin paylaştığı açıklama bulunur. {profileDescription ? "Profil açıklaması yukarıdaki bilgilerle birlikte değerlendirilmelidir." : "Ayrıntılı profil açıklaması henüz paylaşılmamıştır."} {topicTags.length ? `İlan etiketleri ${topicText} başlıklarını içerir.` : "Bu ilan için ayrıca etiket bilgisi paylaşılmamıştır."}</p>
          </section>
          <section className="profile-local-seo">
            <h2>{city} {area} profil ve ilanlarını değerlendirme</h2>
            <p>{city} {area} bölgesindeki profilleri incelerken ilan açıklamasının güncelliğini, yayınlanan fotoğrafları ve sayfada açıkça belirtilen bilgileri birlikte kontrol edin. {item.name} profil sayfası, bu ilana ait mevcut bilgileri tek yerde toplar. Yalnızca yetişkinlere ait, yasalara uygun ve açık rızayla paylaşılmış içerikler yayınlanmalıdır.</p>
          </section>

          {related.length > 0 && <section className="profile-local-seo" aria-labelledby="related-listings-title">
            <h2 id="related-listings-title">{city} {area} bölgesindeki diğer ilanlar</h2>
            <ul className="profile-related-links">
              {related.map(entry => <li key={entry.slug}><Link href={`/${encodeURIComponent(entry.slug)}`}>{entry.name} - {entry.district || entry.area}, {entry.city || "Antalya"} profil bilgileri</Link></li>)}
            </ul>
          </section>}

          <aside className="profile-notice">
            <ShieldCheck size={20} />
            <p><strong>Bilgilendirme</strong><br />Platform yalnızca 18 yaş ve üzeri kullanıcılar içindir. Yalnızca yasalara uygun, yetişkinlerin açık rızasıyla paylaşılan içerikler yayınlanmalıdır.</p>
          </aside>
        </article>

        <div className="detail-bottom-nav"><Link href="/"><ArrowLeft size={17} /> Tüm ilanlara dön</Link><span>18+ · Yalnızca yetişkinler</span></div>
      </div>

      <div className="profile-sticky-contact"><a href={whatsappUrl} target="_blank" rel="noopener noreferrer"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.2 11.8a8.2 8.2 0 0 1-12.1 7.2L3 20l1.1-4.9A8.2 8.2 0 1 1 20.2 11.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M8.3 7.7c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.8 1.8c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .7.6 1 1.4 1.8 2.5 2.3.2.1.4.1.6-.1l.8-.9c.2-.2.4-.2.7-.1l1.7.8c.3.1.4.3.4.5 0 .4-.2 1.2-.7 1.6-.5.5-1.2.7-2 .6-1.1-.1-2.5-.8-3.9-2-1.6-1.4-2.6-3.1-2.8-4.2-.2-1 .1-1.8.6-2.3Z" fill="currentColor"/></svg> WhatsApp'tan Yaz</a></div>
      <footer className="detail-footer"><Link href="/" className="detail-footer-brand">ANTALYA VİTRİN</Link><span>© 2026 Antalya Vitrin. Tüm hakları saklıdır.</span><span>18+</span></footer>
    </main>
  );
}
