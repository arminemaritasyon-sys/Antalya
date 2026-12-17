import Link from "next/link";

export const metadata = { title: "Yönetim | Antalya", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <main className="admin-page">
      <header className="topbar"><Link href="/" className="brand"><span className="brand-mark">A</span><span>antalya<span className="brand-dot">.</span></span></Link><span className="adult-mark">YÖNETİM</span></header>
      <section className="admin-wrap">
        <p className="eyebrow muted">YÖNETİM ALANI</p>
        <h1>Kontrol paneli</h1>
        <p className="section-copy">Bu ekran şu an taslak arayüzdür. Güvenli yönetici girişi, veritabanı ve profil onay akışı bağlanmadan herkese açık kullanıma alınmamalıdır.</p>
        <div className="admin-grid"><div className="admin-tile"><span>01</span><h2>Profil yönetimi</h2><p>Profil ekleme, düzenleme ve yayından kaldırma.</p></div><div className="admin-tile"><span>02</span><h2>Doğrulama</h2><p>Yetişkinlik, açık rıza ve yayın hakkı kontrolleri.</p></div><div className="admin-tile"><span>03</span><h2>SEO ve içerik</h2><p>Sayfa başlıkları, açıklamalar ve indeksleme ayarları.</p></div></div>
        <Link href="/" className="back-link"><span>←</span> Siteye dön</Link>
      </section>
    </main>
  );
}
