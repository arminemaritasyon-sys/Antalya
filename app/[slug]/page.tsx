import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicListing } from "@/lib/listings";
import { ArrowLeft, MapPin, Phone, ShieldCheck, UserRound } from "lucide-react";
import ListingGallery from "./ListingGallery";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await getPublicListing(slug);
  if (!item) return { title: "İlan bulunamadı | Antalya Vitrin", robots: { index: false, follow: false } };
  const title = item.seoTitle || `${item.name} - Antalya ${item.area} Profil İlanı`;
  const description = item.seoDescription || item.description.slice(0, 160) || `${item.area}, Antalya bölgesindeki ${item.name} profil ilanı. Fotoğrafları ve profil detaylarını inceleyin.`;
  return {
    title, description,
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    alternates: { canonical: `https://www.antalyaescort.cloud/${item.slug}` },
    openGraph: { title, description, type: "profile", images: item.coverImage ? [item.coverImage] : item.images?.[0] ? [item.images[0]] : undefined }
  };
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await getPublicListing(slug);
  if (!item) notFound();

  const digits = (item.contactPhone || "").replace(/\D/g, "");
  const whatsappNumber = digits.startsWith("90") ? digits : digits.startsWith("0") ? "9" + digits : digits.length === 10 ? "90" + digits : digits;
  const whatsappMessage = encodeURIComponent("Merhaba Antalya vitrin sitesinden yazıyorum bilgi alabilir miyim");
  const whatsappUrl = whatsappNumber.length >= 12 ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}` : `https://wa.me/?text=${whatsappMessage}`;
  const phone = item.contactPhone?.replace(/[^+0-9]/g, "");

  return (
    <main className="detail-page detail-rework">
      <header className="detail-header">
        <div className="detail-header-inner">
          <Link href="/" className="detail-brand"><span className="detail-brand-mark">AV</span><span className="detail-brand-name">ANTALYA <b>VİTRİN</b></span></Link>
          <Link href="/" className="detail-header-back"><ArrowLeft size={17} /> İlanlara dön</Link>
        </div>
      </header>

      <div className="detail-container">
        <nav className="detail-breadcrumb" aria-label="Sayfa yolu">
          <Link href="/">Ana sayfa</Link><span>/</span><Link href={`/?area=${encodeURIComponent(item.area)}`}>{item.area}</Link><span>/</span><strong>{item.name}</strong>
        </nav>

        <article className="detail-card">
          <section className="profile-hero" aria-label={item.name + " fotoğrafları"}>
            <ListingGallery images={item.images || []} name={item.name} initials={item.initials} />
            <div className="profile-hero-count">{item.images?.length ? `${item.images.length} fotoğraf` : "Profil fotoğrafı"}</div>
          </section>

          <section className="profile-heading">
            <div className="profile-heading-main">
              <div className="profile-location"><MapPin size={17} /> ANTALYA / {item.area.toLocaleUpperCase("tr-TR")}</div>
              <h1>{item.name}</h1>
              <p><MapPin size={17} /> {item.area}, Antalya <span>•</span> <UserRound size={17} /> {item.age} yaş</p>
            </div>
            <div className="profile-age-box"><strong>{item.age}</strong><span>YAŞ</span></div>
          </section>

          <section className="profile-details">
            <h2>Profil hakkında</h2>
            <p className="profile-description">{item.description || `${item.area}, Antalya bölgesinde yayınlanan ${item.name} profiline ait bilgiler.`}</p>
            {item.tags.length > 0 && <div className="profile-tags">{item.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
          </section>

          <section className="profile-local-seo">
            <h2>Antalya {item.area} Profil Bilgileri</h2>
            <p>{item.name} profili, Antalya'nın {item.area} bölgesi için yayınlanan ilanlar arasında yer alır. Bu sayfada profil fotoğraflarını, yaş bilgisini ve ilan açıklamasını inceleyebilirsiniz. Profil bilgileri ve iletişim seçenekleri ilan sahibi tarafından sağlanan bilgilere dayanır.</p>
          </section>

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
