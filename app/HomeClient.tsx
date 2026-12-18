"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Listing } from "./data";
import { Menu, Search, X, MapPin } from "lucide-react";

type HomeBlog = { slug: string; title: string; excerpt: string };
function areaSlug(value: string) {
  return value.toLocaleLowerCase("tr-TR").replace(/ı/g,"i").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
}

export default function HomeClient({ listings, blogs = [], children }: { listings: Listing[]; blogs?: HomeBlog[]; children?: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const areas = useMemo(() => Array.from(new Map(listings.map(item => [areaSlug(item.area), item.area])).entries()).sort((a,b)=>a[1].localeCompare(b[1],"tr")), [listings]);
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
    {menuOpen && <><button className="menu-scrim" aria-label="Menüyü kapat" onClick={() => setMenuOpen(false)} /><nav className="mobile-menu"><a href="#ilanlar" onClick={() => setMenuOpen(false)}>İlanları görüntüle</a><a href="#bolgeler" onClick={() => setMenuOpen(false)}>Bölgeler</a><Link href="/blog" onClick={() => setMenuOpen(false)}>Blog ve rehber</Link><a href="#iletisim" onClick={() => setMenuOpen(false)}>İletişim</a></nav></>}
    {searchOpen && <div className="quick-search"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="İsim veya bölge ara..."/><button onClick={()=>{setQuery("");setSearchOpen(false);}}>Kapat</button></div>}
    <a className="royal-banner" href="#iletisim" aria-label="İlan vermek için tıklayın"><span>♛</span><strong>İLAN VERMEK İÇİN TIKLAYIN</strong><span>♛</span></a>
    <section className="home-seo-intro" aria-labelledby="home-title">
      <h1 id="home-title">Antalya Yetişkin Profil ve İlan Rehberi</h1>
      <p>Antalya Vitrin, Antalya genelinde yayınlanan yetişkin profil ve ilan bilgilerini tek bir yerde incelemeyi sağlayan bir rehberdir. Sayfalarda yer alan bölge, yaş ve açıklama bilgileri ilan sahiplerinin sağladığı kayıtlara dayanır. Bir profili değerlendirmeden önce bilgilerin güncelliğini ve doğruluğunu doğrudan ilan sahibiyle teyit edin.</p>
      <p>Platform yalnızca 18 yaşını doldurmuş kişiler içindir. Yalnızca yetişkinlerin kendi özgür iradeleriyle sağladığı, yasal ve doğrulanabilir içerikler yayınlanır. Rıza dışı, yanıltıcı, üçüncü kişilere ait veya yaşı doğrulanamayan içerikler kabul edilmez.</p>
    </section>
    {areas.length > 0 && <nav className="area-directory" id="bolgeler" aria-label="Antalya bölge kategorileri">
      <h2>Antalya bölge kategorileri</h2>
      <p>Yayınlanmış ilan bulunan bölgeleri seçerek ilgili kayıtları görüntüleyin.</p>
      <div className="area-directory-links">{areas.map(([slug, area]) => <Link key={slug} href={"/bolge/"+slug}><MapPin size={14}/>{area}</Link>)}</div>
    </nav>}
    <section className="listing-feed" id="ilanlar" aria-label="Antalya ilanları">
      <h2 className="section-heading">Güncel Antalya profil ilanları</h2>
      {filtered.map(item => <article className="showcase" key={item.slug}>
        <Link href={"/"+item.slug} className="showcase-link" aria-label={item.name+" profilini görüntüle"}>
          <div className="showcase-photo">
            {(item.coverImage || item.images?.[0]) ? <img className="listing-image" src={item.coverImage || item.images![0]} alt={item.name+" profil fotoğrafı"} /> : <div className="full-photo-placeholder"><span className="placeholder-initials">{item.initials}</span></div>}
          </div>
          <div className="showcase-caption"><h3>{item.name}</h3><span><MapPin size={14}/>{item.area}, Antalya</span></div>
        </Link>
      </article>)}
      {filtered.length===0 && <p className="no-results">Bu aramayla eşleşen ilan bulunamadı.</p>}
    </section>
    <section aria-label="Yayınlanan blog yazıları" className="home-blog-section">
      <div className="home-section-heading"><h2>Antalya rehberi ve blog yazıları</h2><Link href="/blog">Tüm yazıları gör</Link></div>
      {blogs.length > 0 ? <div className="home-blog-list">{blogs.slice(0,6).map(blog => <article key={blog.slug}><Link href={"/blog/" + blog.slug}>{blog.title}</Link>{blog.excerpt && <p>{blog.excerpt}</p>}</article>)}</div> : <p>Rehber içerikleri yayınlandıkça bu alanda listelenir.</p>}
    </section>
    {children}
    <section className="notice" id="iletisim"><strong>İlan ve yayın bilgileri</strong><p>Yalnızca 18 yaşını doldurmuş kişilerin, kendi açık rızalarıyla sağladığı ve yasalara uygun içerikler yayınlanabilir. Fotoğraf, iletişim ve profil bilgileri yayın öncesinde doğrulanmalıdır. Şüpheli veya rıza dışı içerikleri bildirmek için iletişime geçin.</p><a href="mailto:iletisim@antalyaescort.cloud">İlan ve içerik bildirimi için iletişim</a></section>
    <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><span>© 2026 · Tüm hakları saklıdır · 18+</span><Link href="/blog">Antalya Rehberi</Link><a href="/amp">AMP sürümü</a></footer>
  </main>;
}
