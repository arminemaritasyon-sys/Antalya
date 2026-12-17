"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Listing } from "./data";
type HomeBlog = { slug: string; title: string; excerpt: string };
import { Menu, Search, X } from "lucide-react";

export default function HomeClient({ listings, blogs = [], children }: { listings: Listing[]; blogs?: HomeBlog[]; children?: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const filtered = useMemo(() => listings.filter((item) => {
    const q = query.toLocaleLowerCase("tr");
    return (item.name + " " + item.area + " " + item.tags.join(" ")).toLocaleLowerCase("tr").includes(q);
  }), [listings, query]);

  return <main className="portal">
    <header className="site-header">
      <button className="icon-button" aria-label="Menüyü aç" onClick={() => {setSearchOpen(false);setMenuOpen(!menuOpen);}}>{menuOpen ? <X /> : <Menu />}</button>
      <Link href="/" className="site-title">Antalya Escort Bayan</Link>
      <button className="icon-button" aria-label="Arama" onClick={() => {setMenuOpen(false);setSearchOpen(!searchOpen);}}><Search /></button>
    </header>
    {menuOpen && <><button className="menu-scrim" aria-label="Menüyü kapat" onClick={() => setMenuOpen(false)} /><nav className="mobile-menu"><a href="#ilanlar" onClick={() => setMenuOpen(false)}>İlanları görüntüle</a><a href="#bolgeler" onClick={() => setMenuOpen(false)}>Bölgeler</a><a href="#iletisim" onClick={() => setMenuOpen(false)}>İletişim</a></nav></>}
    {searchOpen && <div className="quick-search"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="İsim veya bölge ara..."/><button onClick={()=>{setQuery("");setSearchOpen(false);}}>Kapat</button></div>}
    <a className="royal-banner" href="#iletisim" aria-label="İlan vermek için tıklayın"><span>♛</span><strong>İLAN VERMEK İÇİN TIKLAYIN</strong><span>♛</span></a>
    <section className="listing-feed" id="ilanlar" aria-label="Antalya ilanları">
      {filtered.map(item => <article className="showcase" key={item.slug}>
        <Link href={"/"+item.slug} className="showcase-link" aria-label={item.name+" profilini görüntüle"}>
          <div className="showcase-photo">
            {(item.coverImage || item.images?.[0]) ? <img className="listing-image" src={item.coverImage || item.images![0]} alt={item.name+" profil fotoğrafı"} /> : <div className="full-photo-placeholder"><span className="placeholder-initials">{item.initials}</span></div>}
          </div>
        </Link>
      </article>)}
      {filtered.length===0 && <p className="no-results">Bu aramayla eşleşen ilan bulunamadı.</p>}
    </section>
    {blogs.length > 0 && <section aria-label="Yayınlanan blog yazıları" style={{ padding: "22px 14px", background: "#fff", borderTop: "1px solid #e6e6e6" }}><h2 style={{ margin: "0 0 12px", fontSize: 19, color: "#222" }}>Antalya Rehberi ve Blog Yazıları</h2><div style={{ display: "grid", gap: 10 }}>{blogs.map(blog => <article key={blog.slug} style={{ borderBottom: "1px solid #eee", paddingBottom: 10 }}><Link href={"/blog/" + blog.slug} style={{ color: "#a90032", fontWeight: 800, fontSize: 16, textDecoration: "none" }}>{blog.title}</Link>{blog.excerpt && <p style={{ margin: "5px 0 0", color: "#666", fontSize: 13, lineHeight: 1.55 }}>{blog.excerpt}</p>}</article>)}</div></section>}
    {children}
    <section className="notice" id="iletisim"><strong>İlan ve yayın bilgileri</strong><p>Yalnızca 18 yaşını doldurmuş kişilerin, kendi açık rızalarıyla sağladığı içerikler yayınlanabilir. Fotoğraf, iletişim ve profil bilgileri yayın öncesinde doğrulanmalıdır.</p><a href="mailto:iletisim@antalyaescort.cloud">İlan başvurusu için iletişim</a></section>
    <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><span>© 2026 · Tüm hakları saklıdır · 18+</span><a href="/amp">AMP sürümü</a></footer>
  </main>;
}
