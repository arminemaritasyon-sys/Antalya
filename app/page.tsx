"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { listings } from "./data";
import { Search, MapPin, ShieldCheck, ChevronRight, SlidersHorizontal } from "lucide-react";

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("Tümü");
  const areas = ["Tümü", "Lara", "Konyaaltı", "Muratpaşa"];
  const filtered = useMemo(() => listings.filter((item) => {
    const matchesQuery = (item.name + " " + item.area + " " + item.tags.join(" ")).toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"));
    return matchesQuery && (area === "Tümü" || item.area === area);
  }), [query, area]);

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand"><span className="brand-mark">A</span><span>antalya<span className="brand-dot">.</span></span></Link>
        <div className="top-links"><span className="adult-mark">18+</span><a href="#listeler">Profilleri keşfet</a></div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <p className="eyebrow"><span className="eyebrow-dot" /> ANTALYA PROFİL REHBERİ</p>
          <h1>Şehrin profilleri.<br /><span>Tek bir yerde.</span></h1>
          <p className="hero-copy">Sade, düzenli ve kolay keşfedilebilir bir rehber deneyimi.</p>
          <a className="hero-link" href="#listeler">Profilleri keşfet <ChevronRight size={16} /></a>
        </div>
        <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
      </section>

      <section className="directory" id="listeler">
        <div className="section-heading">
          <div><p className="eyebrow muted">KEŞFET</p><h2>Antalya'da profiller</h2><p className="section-copy">Şimdilik örnek kayıtlar gösteriliyor. Gerçek profiller yalnızca yetişkinlerin doğrulanmış izniyle yayınlanır.</p></div>
          <div className="count">{filtered.length.toString().padStart(2, "0")} <span>PROFİL</span></div>
        </div>

        <div className="filters">
          <label className="searchbox"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="İsim veya bölge ara" aria-label="İsim veya bölge ara" /></label>
          <label className="selectbox"><SlidersHorizontal size={16} /><select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Bölge seç">{areas.map((a) => <option key={a}>{a}</option>)}</select></label>
        </div>

        <div className="listing-stack">
          {filtered.map((item, index) => (
            <Link href={"/" + item.slug} className="listing" key={item.slug}>
              <div className="avatar">{item.initials}<span className="avatar-index">{String(index + 1).padStart(2, "0")}</span></div>
              <div className="listing-main">
                <div className="listing-title-row"><h3>{item.name}</h3>{item.featured && <span className="featured">ÖNE ÇIKAN</span>}</div>
                <p className="listing-meta"><MapPin size={14} /> {item.area} <span className="meta-separator">·</span> {item.age} yaş</p>
                <div className="tag-row">{item.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}</div>
              </div>
              <span className="listing-arrow"><ChevronRight size={20} /></span>
            </Link>
          ))}
          {filtered.length === 0 && <div className="empty">Aramana uygun profil bulunamadı.</div>}
        </div>

        <div className="trust-note"><ShieldCheck size={18} /><p><strong>Güvenli yayın ilkesi</strong><br />Yayınlanacak tüm profil sahipleri 18 yaşından büyük olmalı; kimlik, rıza ve içerik hakları yayın öncesinde doğrulanmalıdır.</p></div>
      </section>

      <footer><Link href="/" className="footer-brand">antalya<span>.</span></Link><p>© 2026 Antalya. Tüm hakları saklıdır.</p><span className="footer-age">18+ · Yalnızca yetişkinler</span></footer>
    </main>
  );
}
