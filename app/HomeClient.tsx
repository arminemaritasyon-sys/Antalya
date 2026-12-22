"use client";
import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import { Listing } from "./data";
import { getIndexedLocationPaths, locationSlug } from "@/lib/locations";
import { Menu, Search, X, MapPin, ArrowRight } from "lucide-react";

type HomeBlog = { slug: string; title: string; excerpt: string; cover_image?: string };

function optimizedImageUrl(src: string, width: number, quality: number) {
  const path = src.startsWith("https://www.antalyaescort.cloud")
    ? src.slice("https://www.antalyaescort.cloud".length)
    : src;
  if (!path.startsWith("/api/media/")) return src;
  return `/cdn-cgi/image/width=${width},quality=${quality},format=auto,fit=cover${path}`;
}
export default function HomeClient({ listings, blogs = [], children, showHomeSeo = true }: { listings: Listing[]; blogs?: HomeBlog[]; children?: React.ReactNode; showHomeSeo?: boolean }) {
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const areas = useMemo(() => {
    const validPaths = getIndexedLocationPaths(listings);
    const grouped = new Map<string, { href: string; label: string }>();
    for (const item of listings) {
      const city = item.city || "Antalya";
      const district = item.district || item.area;
      if (!district) continue;
      const href = "/bolge/" + locationSlug(city) + "/" + locationSlug(district);
      if (!validPaths.has(href)) continue;
      grouped.set(href, { href, label: district + ", " + city });
    }
    return Array.from(grouped.values()).sort((a, b) => a.label.localeCompare(b.label, "tr"));
  }, [listings]);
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
    <a className="royal-banner" href="/ilan-ekle" aria-label="İlan eklemek için tıklayın"><span>♛</span><strong>İLAN VERMEK İÇİN TIKLAYIN</strong><span>♛</span></a>
    <section className="listing-feed" id="ilanlar" aria-label="Antalya ilanları">
      {filtered.map(item => <article className="showcase" key={item.slug}>
        <Link href={"/"+item.slug} className="showcase-link" aria-label={item.name+" profilini görüntüle"}>
          <div className="showcase-card">
            <div className="showcase-gallery"><div className="showcase-track">
              {(item.images?.length ? item.images : item.coverImage ? [item.coverImage] : []).slice(0,4).map((src,index) => <div className="showcase-slide" key={src+index}><Image src={optimizedImageUrl(src, 480, 68)} alt={item.name+" fotoğraf "+(index+1)} width={480} height={600} sizes="(max-width: 600px) 25vw, 180px" priority={listings[0]?.slug===item.slug && index===0} loading={listings[0]?.slug===item.slug && index===0 ? "eager" : "lazy"} fetchPriority={listings[0]?.slug===item.slug && index===0 ? "high" : "auto"} quality={60}/></div>)}
              {(!item.images?.length && !item.coverImage) && <div className="showcase-empty">{item.initials}</div>}
            </div></div>
            <div className="showcase-info">
              <strong className="showcase-name">{item.name}<span>♥</span></strong>
              <div className="showcase-line"><span className="showcase-symbol">⌂</span><span>{item.availability || "Ev · Otel · Rezidans"}</span></div>
              <div className="showcase-line"><span className="showcase-symbol">◆</span><span>{item.age} yaş · {item.height ? item.height+" cm" : "Boy belirtilmedi"} · {item.weight ? item.weight+" kg" : "Kilo belirtilmedi"}</span></div>
              <div className="showcase-line"><span className="showcase-symbol">♥</span><span>{item.listingType || "Bireysel"}</span></div>
              <span className="showcase-contact">☎ &nbsp; İLETİŞİME GEÇ</span>
            </div>
          </div>
        </Link>
      </article>)}
      {filtered.length===0 && <p className="no-results">Bu aramayla eşleşen ilan bulunamadı.</p>}
    </section>
    {showHomeSeo && (
    <section className="home-seo-intro" aria-labelledby="home-title">
      <h1 id="home-title">Antalya Yetişkin Profil ve İlan Rehberi</h1>
      <p>Antalya Vitrin, Antalya genelinde yayınlanan yetişkin profil ve ilan bilgilerini tek bir yerde incelemeyi sağlayan bir rehberdir. Sayfalarda yer alan bölge, yaş ve açıklama bilgileri ilan sahiplerinin sağladığı kayıtlara dayanır. Bir profili değerlendirmeden önce bilgilerin güncelliğini ve doğruluğunu doğrudan ilan sahibiyle teyit edin.</p>
      <p>Platform yalnızca 18 yaşını doldurmuş kişiler içindir. Yalnızca yetişkinlerin kendi özgür iradeleriyle sağladığı, yasal ve doğrulanabilir içerikler yayınlanır. Rıza dışı, yanıltıcı, üçüncü kişilere ait veya yaşı doğrulanamayan içerikler kabul edilmez.</p>
    </section>
    )}

    {areas.length > 0 && <nav className="area-directory" id="bolgeler" aria-label="Antalya bölge kategorileri">
      <h2>Antalya bölge kategorileri</h2>
      <p>Yayınlanmış ilan bulunan bölgeleri seçerek ilgili kayıtları görüntüleyin.</p>
      <div className="area-directory-links">{areas.map(({ href, label }) => <Link key={href} href={href}><MapPin size={14}/>{label}</Link>)}</div>
    </nav>}
    {blogs.length > 0 && (
      <section className="home-blog-section" aria-labelledby="home-blog-title">
        <h2 id="home-blog-title">Antalya Rehberi ve Blog Yazıları</h2>
        <div className="home-blog-list">
          {blogs.map(blog => (
            <article key={blog.slug} className="home-blog-item">
              <Link href={"/blog/" + blog.slug} className={blog.cover_image ? "home-blog-link has-cover" : "home-blog-link"}
                aria-labelledby={"preview-" + blog.slug}>
                <div className="home-blog-copy">
                  <h3 id={"preview-" + blog.slug}>{blog.title}</h3>
                  {blog.excerpt && <p>{blog.excerpt}</p>}
                  <span className="home-blog-readmore">Devamını oku <ArrowRight size={15} aria-hidden="true" /></span>
                </div>
                {blog.cover_image && (
                  <Image className="home-blog-image" src={optimizedImageUrl(blog.cover_image, 420, 65)}
                    alt="" width={420} height={320} sizes="(max-width: 600px) 30vw, 180px" loading="lazy" quality={65} />
                )}
              </Link>
            </article>
          ))}
        </div>
        <Link href="/blog#yazilar" className="home-blog-all">
          Tüm yazıları görüntüle <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>
    )}
    {children}
    <section className="notice" id="iletisim"><strong>İlan ve yayın bilgileri</strong><p>Yalnızca 18 yaşını doldurmuş kişilerin, kendi açık rızalarıyla sağladığı içerikler yayınlanabilir. Fotoğraf, iletişim ve profil bilgileri yayın öncesinde doğrulanmalıdır.</p><a href="mailto:iletisim@antalyaescort.cloud">İlan başvurusu için iletişim</a></section>
    <footer className="portal-footer"><strong>ANTALYA VİTRİN</strong><Link href="/blog">Blog ve rehber</Link><span>© 2026 · Tüm hakları saklıdır · 18+</span></footer>
  </main>;
}
