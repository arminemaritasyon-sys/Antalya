import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicListing } from "@/lib/listings";
import { ArrowLeft, MapPin, Phone, ShieldCheck, UserRound, Images } from "lucide-react";
import ListingGallery from "./ListingGallery";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await getPublicListing(slug);
  if (!item) return { title: "İlan bulunamadı | Antalya Vitrin", robots: { index: false, follow: false } };
  return {
    title: item.seoTitle || `${item.name} | Antalya Profil Vitrini`,
    description: item.seoDescription || item.description.slice(0, 160) || `${item.area} bölgesinde ${item.name} profil bilgileri.`,
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    alternates: { canonical: `https://www.antalyaescort.cloud/${item.slug}` },
    openGraph: { title: item.seoTitle || item.name, description: item.seoDescription || item.description.slice(0, 160), type: "profile" }
  };
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await getPublicListing(slug);
  if (!item) notFound();
  const phone = item.contactPhone?.replace(/[^+0-9]/g, "");

  return (
    <main className="detail-page">
      <header className="detail-header">
        <div className="detail-header-inner">
          <Link href="/" className="detail-brand" aria-label="Antalya Vitrin ana sayfa">
            <span className="detail-brand-mark">AV</span>
            <span className="detail-brand-name">ANTALYA <b>VİTRİN</b></span>
          </Link>
          <Link href="/" className="detail-header-back"><ArrowLeft size={17} /> İlanlara dön</Link>
        </div>
      </header>

      <div className="detail-container">
        <nav className="detail-breadcrumb" aria-label="Sayfa yolu">
          <Link href="/">Ana sayfa</Link><span>/</span><span>{item.area}</span><span>/</span><strong>{item.name}</strong>
        </nav>

        <article className="detail-card">
          <div className="detail-titlebar">
            <div>
              <div className="detail-eyebrow">ANTALYA PROFİL İLANI</div>
              <h1>{item.name}</h1>
              <div className="detail-subtitle"><MapPin size={18} /> {item.area}, Antalya</div>
            </div>
            <div className="detail-age"><span>YAŞ</span><strong>{item.age}</strong></div>
          </div>

          <div className="detail-content-grid">
            <section className="detail-gallery-column" aria-label="Fotoğraflar">
              <div className="detail-section-heading"><Images size={18} /> Fotoğraflar</div>
              <ListingGallery images={item.images || []} name={item.name} initials={item.initials} />
              <p className="detail-photo-note">Fotoğraflar ilan sahibi tarafından eklenmiştir.</p>
            </section>

            <aside className="detail-info-column">
              <section className="detail-info-section">
                <h2>Profil bilgileri</h2>
                <dl className="detail-facts">
                  <div><dt><MapPin size={17} /> Bölge</dt><dd>{item.area}, Antalya</dd></div>
                  <div><dt><UserRound size={17} /> Yaş</dt><dd>{item.age}</dd></div>
                </dl>
                {item.tags.length > 0 && <div className="detail-tags" aria-label="Özellikler">{item.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
              </section>

              <section className="detail-info-section detail-description">
                <h2>Hakkında</h2>
                <p>{item.description || "Bu profil için henüz açıklama eklenmemiş."}</p>
              </section>

              {phone && (
                <section className="detail-contact">
                  <div className="detail-contact-copy">
                    <span className="detail-contact-icon"><Phone size={20} /></span>
                    <span><strong>Telefonla iletişim</strong><small>Arama yapmak için butona dokunun.</small></span>
                  </div>
                  <a href={`tel:${phone}`}><Phone size={18} /> Telefon et</a>
                </section>
              )}

              <aside className="detail-safety">
                <ShieldCheck size={21} />
                <p><strong>Önemli bilgilendirme</strong><br />Platform yalnızca 18 yaş ve üzeri kullanıcılar içindir. İçeriklerin yasalara ve kişilerin açık rızasına uygun olması gerekir. Şüpheli veya izinsiz içerikleri bildirin.</p>
              </aside>
            </aside>
          </div>
        </article>

        <div className="detail-bottom-nav"><Link href="/"><ArrowLeft size={17} /> Tüm ilanlara geri dön</Link><span>18+ · Yalnızca yetişkinler</span></div>
      </div>

      <footer className="detail-footer">
        <Link href="/" className="detail-footer-brand">ANTALYA VİTRİN</Link>
        <span>© 2026 Antalya Vitrin. Tüm hakları saklıdır.</span>
        <span>18+</span>
      </footer>
    </main>
  );
}
