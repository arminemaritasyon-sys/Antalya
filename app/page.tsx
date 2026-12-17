"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getPublicListings } from "@/lib/listings";
import { Menu, Search, MapPin, ChevronRight, X } from "lucide-react";

export default async function HomePage() {\n  const listings = await getPublicListings();
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("Tümü");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const areas = ["Tümü", "Lara", "Konyaaltı", "Muratpaşa"];
  const filtered = useMemo(() => listings.filter((item) => {
    const q = query.toLocaleLowerCase("tr");
    return (item.name + " " + item.area + " " + item.tags.join(" ")).toLocaleLowerCase("tr").includes(q) && (area === "Tümü" || item.area === area);
  }), [query, area]);

  return (
    <main className="portal">
      <header className="site-header">
        <button className="icon-button" aria-label="Menüyü aç" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
        <Link href="/" className="site-title">Antalya Escort Bayan</Link>
        <button className="icon-button" aria-label="Arama" onClick={() => setSearchOpen(!searchOpen)}><Search /></button>
      </header>
      {menuOpen && <nav className="mobile-menu"><a href="#ilanlar" onClick={() => setMenuOpen(false)}>İlanları görüntüle</a><a href="#bolgeler" onClick={() => setMenuOpen(false)}>Bölgeler</a><a href="#iletisim" onClick={() => setMenuOpen(false)}>İletişim</a></nav>}
      {searchOpen && <div className="quick-search"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="İsim veya bölge ara..." autoFocus/><button onClick={()=>setSearchOpen(false)}>Kapat</button></div>}
      <a className="post-ad" href="#iletisim">İLAN VERMEK İÇİN TIKLAYIN</a>
      <div className="royal-banner"><span>♛</span><strong>ANTALYA VİTRİN</strong><span>♛</span></div>
      <section className="intro-strip"><div><span className="live-dot"/> ANTALYA PROFİL VİTRİNİ</div><span className="intro-count">{filtered.length} ilan</span></section>
      <section className="listing-feed" id="ilanlar" aria-label="Antalya ilanları">
        {filtered.map((item) => (
          <article className="showcase" key={item.slug}>
            <Link href={"/" + item.slug} className="showcase-link" aria-label={item.name + " profilini görüntüle"}>
              <div className="showcase-photo">
                <div className="full-photo-placeholder"><span className="photo-watermark">ANTALYA VİTRİN</span><span className="placeholder-initials">{item.initials}</span><span className="photo-location">{item.area.toLocaleUpperCase("tr")} · ANTALYA</span></div>
                <div className="showcase-copy"><span className="showcase-kicker">{item.area.toLocaleUpperCase("tr")} · ANTALYA</span><h2>{item.name}</h2><span className="showcase-sub">{item.tags.join(" · ")}</span></div>
                {item.featured && <span className="showcase-ribbon">ÖNE ÇIKAN İLAN</span>}
              </div>
              <div className="showcase-footer"><span><MapPin size={14}/>{item.area}</span><strong>PROFİLİ GÖRÜNTÜLE <ChevronRight size={17}/></strong></div>
            </Link>
          </article>
        ))}
        {filtered.length === 0 && <p className="no-results">Bu aramayla eşleşen ilan bulunamadı.</p>}
      </section>
      <section className="directory-tools" id="bolgeler"><div className="tools-heading"><span>BÖLGEYE GÖRE KEŞFET</span><strong>Antalya</strong></div><div className="area-filters">{areas.map(a=><button key={a} className={area===a?"active":""} onClick={()=>setArea(a)}>{a}</button>)}</div></section>
      <section className="notice" id="iletisim"><strong>İlan ve yayın bilgileri</strong><p>Yalnızca 18 yaşını doldurmuş kişilerin, kendi açık rızalarıyla sağladığı içerikler yayınlanabilir. Fotoğraf, iletişim ve profil bilgileri yayın öncesinde doğrulanmalıdır.</p><a href="mailto:iletisim@antalyaescort.cloud">İlan başvurusu için iletişim</a></section>
      <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><span>© 2026 · Tüm hakları saklıdır · 18+</span><a href="/amp">AMP sürümü</a><a href="/yonetim">Yönetim</a></footer>
    </main>
  );
}
