import Link from "next/link";
import { notFound } from "next/navigation";
import { listings } from "../data";
import { ArrowLeft, MapPin, ShieldCheck } from "lucide-react";

export function generateStaticParams() {
  return listings.map((item) => ({ slug: item.slug }));
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = listings.find((entry) => entry.slug === slug);
  if (!item) notFound();

  return (
    <main className="profile-page">
      <header className="topbar"><Link href="/" className="brand"><span className="brand-mark">A</span><span>antalya<span className="brand-dot">.</span></span></Link><span className="adult-mark">18+</span></header>
      <div className="profile-wrap">
        <Link href="/" className="back-link"><ArrowLeft size={16} /> Tüm profiller</Link>
        <div className="profile-card">
          <div className="profile-cover"><div className="profile-avatar">{item.initials}</div></div>
          <div className="profile-content">
            <p className="eyebrow muted">ANTALYA · PROFİL</p>
            <h1>{item.name}</h1>
            <p className="profile-meta"><MapPin size={15} /> {item.area} <span>·</span> {item.age} yaş</p>
            <div className="tag-row">{item.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>
            <div className="profile-divider" />
            <h2>Hakkında</h2><p className="profile-description">{item.description}</p>
            <div className="trust-note"><ShieldCheck size={18} /><p>Bu profil örnek amaçlıdır. Gerçek kişi bilgileri, fotoğrafları ve iletişim kanalları yalnızca kişinin yetişkinliği, açık rızası ve yayın hakları doğrulandıktan sonra eklenebilir.</p></div>
          </div>
        </div>
      </div>
      <footer><Link href="/" className="footer-brand">antalya<span>.</span></Link><p>© 2026 Antalya. Tüm hakları saklıdır.</p><span className="footer-age">18+</span></footer>
    </main>
  );
}
