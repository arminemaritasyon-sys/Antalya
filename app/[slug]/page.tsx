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
        <Link href="/" className="detail-brand" aria-label="Antalya Vitrin ana sayfa">
          <span className="detail-brand-mark">A</span><span>ANTALYA<span className="detail-brand-dot">.</span></span>
        </Link>
        <span className="detail-header-note">PROFİL VİTRİNİ</span>
        <span className="detail-age-mark">18+</span>
      </header>

      <div className="detail-container">
        <nav className="detail-breadcrumb" aria-label="Sayfa yolu">
          <Link href="/"><ArrowLeft size={16} /> Tüm ilanlar</Link>
          <span>/</span><span>{item.area}</span><span>/</span><strong>{item.name}</strong>
        </nav>

        <article className="detail-card">
          <div className="detail-gallery-wrap">
            <div className="detail-gallery-heading">
              <span><Images size={15} /> FOTOĞRAF GALERİSİ</span>
              <span>18+ PROFİL</span>
            </div>
            <ListingGallery images={item.images || []} name={item.name} initials={item.initials} />
          </div>

          <div className="detail-body">
            <section className="detail-intro">
              <div className="detail-kicker"><span className="detail-live-dot" /> ANTALYA · {item.area.toLocaleUpperCase("tr-TR")}</div>
              <h1>{item.name}</h1>
              <div className="detail-facts">
                <span><MapPin size={16} /> {item.area}, Antalya</span>
                <i />
                <span><UserRound size={16} /> {item.age} yaş</span>
              </div>
              <div className="detail-tags">{item.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
            </section>

            <div className="detail-rule" />

            <section className="detail-description">
              <h2>Profil hakkında</h2>
              <p>{item.description || "Bu profil için henüz açıklama eklenmemiş."}</p>
            </section>

            {phone && (
              <section className="detail-contact">
                <div><span className="detail-contact-icon"><Phone size={19} /></span><div><strong>İletişim</strong><small>Telefon ile iletişime geç</small></div></div>
                <a href={`tel:${phone}`}>Ara <Phone size={16} /></a>
              </section>
            )}

            <aside className="detail-safety">
              <ShieldCheck size={20} />
              <p><strong>Güvenli yayın ilkesi</strong><br />Yalnızca 18 yaşını doldurmuş kişilere ait, açık rıza ve yayın hakkı bulunan içerikler yayınlanmalıdır. Şüpheli veya izinsiz içerikleri bildirin.</p>
            </aside>
          </div>
        </article>

        <div className="detail-bottom-nav"><Link href="/"><ArrowLeft size={16} /> Diğer ilanlara dön</Link><span>ANTALYA VİTRİN · 18+</span></div>
      </div>

      <footer className="detail-footer"><Link href="/" className="detail-footer-brand">ANTALYA<span>.</span></Link><span>© 2026 Antalya Vitrin. Tüm hakları saklıdır.</span><span>18+</span></footer>
    </main>
  );
}
